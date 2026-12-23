#!/usr/bin/env node
// The foundry conductor's eyes and hands. Reads docs/PIPELINE.md and git for the
// apps in the apps folder, and starts and lands task worktrees.
//
//   node foundry.mjs [app ...]              one block per app
//   node foundry.mjs owned <app> <Tn>       files the task's branch changed outside its owns:
//   node foundry.mjs start <app> <Tn> <slug>  worktree + branch + node_modules for a task
//   node foundry.mjs land  <app> <Tn>       merge base in, npm run check, fast-forward base, clear up
//
// The apps folder is the apps_dir setting (lib/settings.mjs): FOUNDRY_APPS_DIR,
// then ~/.config/foundry/settings.json, then ~/code/expo.

import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { settings } from './lib/settings.mjs';

const ROOT = settings().apps_dir;
const TREES = join(ROOT, '.worktrees');
const SKIP = new Set(['app-lab', 'research', 'node_modules']);

const sh = (cmd, args, cwd) => {
  try {
    return execFileSync(cmd, args, { cwd, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const git = (dir, ...args) => sh('git', args, dir);
// Runs a step that must succeed, showing its output; returns the exit status.
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, stdio: 'inherit' }).status ?? 1;
const cut = (s, n = 110) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const die = (msg, code = 2) => { console.error(msg); process.exit(code); };

export function parsePipeline(text) {
  const p = { stage: null, waitingOn: '', appleReady: false, tasks: [], gates: [], ownerItems: [], loose: [] };
  const fm = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) {
    p.stage = fm[1].match(/^stage:[ \t]*(\S+)/m)?.[1] ?? null;
    p.waitingOn = fm[1].match(/^waiting_on:[ \t]*(.*)$/m)?.[1].trim() ?? '';
    p.appleReady = /^apple_ready:[ \t]*true/m.test(fm[1]);
    text = text.slice(fm[0].length);
  }
  let top = '';
  let sub = '';
  let last = null;
  let pos = 0;
  const openGates = []; // { text, top, sub }
  for (const line of text.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    let m;
    if ((m = line.match(/^##\s+(.*)$/))) { top = m[1].trim(); sub = ''; last = null; }
    else if ((m = line.match(/^###\s+(.*)$/))) { sub = m[1].trim(); last = null; }
    else if ((m = line.match(/^- \[([ xX~])\]\s+GATE:\s*(.*)$/))) {
      const gate = { text: m[2].replace(/\s*@owner\b/, '').trim(), done: m[1].toLowerCase() === 'x', top, sub, pos: pos++ };
      p.gates.push(gate);
      if (!gate.done) openGates.push(gate);
      last = null;
    } else if ((m = line.match(/^\s*- \[([ xX~])\]\s+(T\d+)\s+(.*)$/))) {
      // A gate holds the tasks below it in its own workstream, and every later stage.
      const gate = openGates.find((g) => (g.top === top ? g.sub === sub || !g.sub : true));
      last = {
        id: m[2], text: m[3].trim(), top, sub, behindGate: gate?.text ?? null, pos: pos++,
        state: m[1].toLowerCase() === 'x' ? 'done' : m[1] === '~' ? 'doing' : 'todo',
        owner: /@owner\b/.test(m[3]), owns: [], needs: [], doneWhen: '', agent: '',
      };
      p.tasks.push(last);
    } else if ((m = line.match(/^- \[([ ~])\]\s+(.*)$/))) {
      (/@owner\b/.test(m[2]) ? p.ownerItems : p.loose).push({ text: m[2].trim(), top, sub, state: m[1] === '~' ? 'doing' : 'todo' });
      last = null;
    } else if (last && (m = line.match(/^\s+- (owns|needs|done when|agent):\s*(.*)$/))) {
      const list = m[2].split(',').map((s) => s.trim().replace(/^`|`$/g, '')).filter(Boolean);
      if (m[1] === 'owns') last.owns = list;
      else if (m[1] === 'needs') last.needs = list;
      else if (m[1] === 'agent') last.agent = m[2].trim();
      else last.doneWhen = m[2].trim();
    }
  }
  return p;
}

// "src/app/(tabs)/log/**" -> "src/app/(tabs)/log"; "**" -> "" (whole repo)
const base = (glob) => glob.replace(/\/?\*.*$/, '').replace(/\/$/, '');
const within = (file, glob) => {
  const b = base(glob);
  return b === '' || file === b || file.startsWith(`${b}/`);
};
const overlap = (a, b) => a.some((x) => b.some((y) => {
  const [p, q] = [base(x), base(y)];
  return p === '' || q === '' || p === q || p.startsWith(`${q}/`) || q.startsWith(`${p}/`);
}));

function classify(p) {
  const byId = new Map(p.tasks.map((t) => [t.id, t]));
  const doing = p.tasks.filter((t) => t.state === 'doing');
  const ready = [];
  const blocked = [];
  for (const t of p.tasks.filter((x) => x.state === 'todo')) {
    const why = [];
    if (t.owner) why.push('@owner');
    if (t.behindGate) why.push(`behind GATE: ${t.behindGate}`);
    const unmet = t.needs.filter((id) => byId.get(id)?.state !== 'done');
    if (unmet.length) why.push(`needs ${unmet.join(', ')}`);
    if (!t.owns.length && t.agent !== 'device-tester' && t.agent !== 'release-reviewer' && t.agent !== 'app-researcher') why.push('no owns: line');
    const clash = doing.filter((d) => overlap(t.owns, d.owns)).map((d) => d.id);
    if (clash.length) why.push(`shares paths with in-flight ${clash.join(', ')}`);
    (why.length ? blocked : ready).push({ ...t, why });
  }
  return { doing, ready, blocked };
}

function baseBranch(dir) {
  const heads = git(dir, 'branch', '--format=%(refname:short)').split('\n');
  return heads.includes('main') ? 'main' : heads.includes('master') ? 'master' : '';
}

function worktrees(dir) {
  const list = [];
  for (const block of git(dir, 'worktree', 'list', '--porcelain').split('\n\n')) {
    const path = block.match(/^worktree (.*)$/m)?.[1];
    const branch = block.match(/^branch refs\/heads\/(.*)$/m)?.[1];
    if (path && branch?.startsWith('task/')) list.push({ path, branch });
  }
  return list;
}

function load(app, id) {
  const dir = join(ROOT, app);
  const file = join(dir, 'docs', 'PIPELINE.md');
  if (!existsSync(join(dir, '.git'))) die(`${app} is not a git repository`);
  if (!existsSync(file)) die(`${app} has no docs/PIPELINE.md`);
  const task = parsePipeline(readFileSync(file, 'utf8')).tasks.find((t) => t.id.toLowerCase() === String(id).toLowerCase());
  if (!task) die(`${id} is not in ${app}'s docs/PIPELINE.md`);
  const main = baseBranch(dir);
  if (!main) die(`${app} has no main or master branch`);
  const tid = task.id.toLowerCase();
  const tree = worktrees(dir).find((w) => w.branch.startsWith(`task/${tid}-`));
  return { dir, task, main, tid, tree };
}

function outsideOwns(dir, main, branch, task) {
  const files = git(dir, 'diff', '--name-only', `${main}...${branch}`).split('\n').filter(Boolean);
  return { files, outside: files.filter((f) => !task.owns.some((g) => within(f, g))) };
}

function owned(app, id) {
  const { dir, task, main, tree } = load(app, id);
  if (!tree) die(`no worktree on a task/${task.id.toLowerCase()}-* branch`);
  const { files, outside } = outsideOwns(dir, main, tree.branch, task);
  console.log(`${tree.branch}: ${files.length} files changed, ${outside.length} outside owns (${task.owns.join(', ') || 'none declared'})`);
  for (const f of outside) console.log(`  outside: ${f}`);
  process.exit(outside.length ? 1 : 0);
}

function start(app, id, slug) {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) die('usage: start <app> <Tn> <slug>   (slug: lowercase words joined by -)');
  const { dir, task, main, tid, tree } = load(app, id);
  if (tree) die(`${task.id} already has a worktree: ${tree.path}`);
  if (task.state === 'done') die(`${task.id} is already ticked`);
  if (!task.owns.length) die(`${task.id} has no owns: line`);
  const branch = `task/${tid}-${slug}`;
  const wt = join(TREES, app, `${tid}-${slug}`);
  mkdirSync(dirname(wt), { recursive: true });
  if (run('git', ['-C', dir, 'worktree', 'add', wt, '-b', branch, main])) die('git worktree add failed');
  // node_modules is an APFS clone of the checkout's: seconds, and no extra disk until files change.
  const lock = (d) => (existsSync(join(d, 'package-lock.json')) ? readFileSync(join(d, 'package-lock.json'), 'utf8') : '');
  const cloned = existsSync(join(dir, 'node_modules')) && lock(dir) === lock(wt)
    && run('cp', ['-cR', join(dir, 'node_modules'), join(wt, 'node_modules')]) === 0;
  if (!cloned && run('npm', ['ci'], wt)) die(`npm ci failed in ${wt}`);
  // Git-ignored env files the app reads at bundle time.
  for (const f of readdirSync(dir).filter((n) => /^\.env(\..+)?\.local$|^\.env$/.test(n))) copyFileSync(join(dir, f), join(wt, f));
  console.log(`\nReady: ${task.id}\n  worktree: ${wt}\n  branch:   ${branch} (from ${main})\n  deps:     ${cloned ? 'cloned from the checkout' : 'npm ci'}\n  owns:     ${task.owns.join(', ')}`);
}

function land(app, id) {
  const { dir, task, main, tree } = load(app, id);
  if (!tree) die(`no worktree on a task/${task.id.toLowerCase()}-* branch`);
  const { path: wt, branch } = tree;
  const step = (n, what) => console.log(`\n[${n}/6] ${what}`);

  step(1, 'Evidence');
  const ahead = Number(git(dir, 'rev-list', '--count', `${main}..${branch}`) || 0);
  if (!ahead) die(`${branch} has no commits beyond ${main}: nothing to land`, 3);
  const dirty = git(wt, 'status', '--porcelain');
  if (dirty) die(`${wt} has uncommitted files; back to the agent:\n${dirty}`, 3);
  console.log(git(dir, 'log', '--oneline', `${main}..${branch}`));

  step(2, 'Ownership');
  const { outside } = outsideOwns(dir, main, branch, task);
  if (outside.length) die(`changed outside owns (${task.owns.join(', ')}):\n${outside.map((f) => `  ${f}`).join('\n')}\nSend it back, or widen owns: when the change belongs to the task.`, 3);

  step(3, `Bring ${main} in`);
  const before = git(wt, 'rev-parse', 'HEAD');
  if (run('git', ['-C', wt, 'merge', '--no-edit', main])) {
    const files = git(wt, 'diff', '--name-only', '--diff-filter=U');
    run('git', ['-C', wt, 'merge', '--abort']);
    die(`conflict with ${main} (merge aborted, worktree unchanged); back to the agent:\n${files}`, 4);
  }
  const lockMoved = git(wt, 'diff', '--name-only', before, 'HEAD').split('\n').includes('package-lock.json');
  if (lockMoved && run('npm', ['ci'], wt)) die('npm ci failed after the merge', 5);

  step(4, 'npm run check on the merged tree');
  if (run('npm', ['run', 'check'], wt)) die('npm run check failed on the merged tree; back to the agent', 5);

  step(5, `Advance ${main}`);
  const taskTouchedLock = git(dir, 'diff', '--name-only', `${main}...${branch}`).split('\n').includes('package-lock.json');
  const here = git(dir, 'branch', '--show-current');
  const moved = here === main
    ? run('git', ['-C', dir, 'merge', '--ff-only', branch])
    : run('git', ['-C', dir, 'fetch', '.', `${branch}:${main}`]);
  if (moved) die(`could not fast-forward ${main} (uncommitted files in ${dir} in the way?)`, 6);

  step(6, 'Clear up');
  run('git', ['-C', dir, 'worktree', 'remove', wt]);
  run('git', ['-C', dir, 'branch', '-d', branch]);
  console.log(`\nLanded ${task.id} on ${main} (${ahead} commits).`);
  if (taskTouchedLock) console.log(`NOTE: package-lock.json changed. Run \`npm ci\` in ${dir} before the next device walk or task start.`);
  if (here !== main) console.log(`NOTE: ${dir} is on ${here}, not ${main}; ${main} moved without touching its files.`);
}

function report(names) {
  let n = 0;
  let inFlight = 0;
  for (const name of names) {
    const dir = join(ROOT, name);
    if (!existsSync(join(dir, 'app.json')) && !existsSync(join(dir, 'package.json'))) continue;
    n += 1;
    const hasGit = existsSync(join(dir, '.git'));
    const main = hasGit ? baseBranch(dir) : '';
    const here = hasGit ? git(dir, 'branch', '--show-current') : '';
    const dirty = hasGit ? git(dir, 'status', '--porcelain').split('\n').filter(Boolean).length : 0;
    const flags = [
      hasGit ? `${here}${dirty ? ` +${dirty} uncommitted` : ''}${git(dir, 'remote') ? '' : ', no remote'}` : 'no git',
      hasGit && here !== main ? `OFF BASE (${main || 'no main/master'})` : '',
    ].filter(Boolean);
    const file = join(dir, 'docs', 'PIPELINE.md');
    if (!existsSync(file)) { console.log(`\n## ${name}  [no docs/PIPELINE.md]  ${flags.join(' · ')}`); continue; }
    const p = parsePipeline(readFileSync(file, 'utf8'));
    const { doing, ready, blocked } = classify(p);
    console.log(`\n## ${name}  [${p.stage ?? 'no stage'}]  ${flags.join(' · ')}`);
    if (p.waitingOn) console.log(`   waiting on owner: ${p.waitingOn}`);
    // Lines that wait on Apple stay quiet until apple_ready is true.
    const live = (t) => p.appleReady || !/waits on `?apple_ready/.test(t.text);
    for (const g of p.gates.filter((x) => !x.done && live(x))) {
      const above = [...p.tasks, ...p.loose.map((l) => ({ ...l, pos: -1 }))]
        .filter((t) => t.top === g.top && t.sub === g.sub && t.state !== 'done' && (t.pos === -1 || t.pos < g.pos)).length;
      if (!above) console.log(`   gate READY for the owner: ${g.text}`);
    }
    for (const o of p.ownerItems.slice(0, 5)) console.log(`   owner: ${cut(o.text)}`);
    if (p.ownerItems.length > 5) console.log(`   owner: +${p.ownerItems.length - 5} more`);
    const trees = hasGit ? worktrees(dir) : [];
    for (const t of doing) {
      const wt = trees.find((w) => w.branch.startsWith(`task/${t.id.toLowerCase()}-`));
      const ahead = wt ? git(dir, 'rev-list', '--count', `${main}..${wt.branch}`) : '';
      const where = wt ? `[${wt.branch}, ${ahead} commits]` : t.owns.length ? '[NO WORKTREE]' : '[no worktree needed]';
      console.log(`   in flight: ${t.id} ${cut(t.text, 70)}  ${where}`);
      inFlight += 1;
    }
    for (const w of trees.filter((x) => !doing.some((t) => x.branch.startsWith(`task/${t.id.toLowerCase()}-`)))) {
      console.log(`   stray worktree: ${w.branch} at ${w.path}`);
    }
    for (const t of ready.slice(0, 6)) console.log(`   ready: ${t.id} ${cut(t.text, 70)}${t.agent ? `  (${t.agent})` : ''}`);
    if (ready.length > 6) console.log(`   ready: +${ready.length - 6} more`);
    for (const t of blocked.slice(0, 6)) console.log(`   blocked: ${t.id} ${cut(t.text, 50)}  <- ${t.why.join('; ')}`);
    if (blocked.length > 6) console.log(`   blocked: +${blocked.length - 6} more`);
    const loose = p.loose.filter((l) => l.state === 'todo' && live(l));
    if (loose.length) console.log(`   open checklist items: ${loose.length} (cut into tasks, or tick once their tasks landed; first: ${cut(loose[0].text, 50)})`);
  }
  console.log(`\n${n} apps · ${inFlight} tasks in flight`);
}

const args = process.argv.slice(2);
if (args[0] === 'owned') owned(args[1], args[2]);
else if (args[0] === 'start') start(args[1], args[2], args[3]);
else if (args[0] === 'land') land(args[1], args[2]);
else {
  if (!existsSync(ROOT)) die(`No apps folder at ${ROOT}. Set apps_dir (the plugin's settings, or ~/.config/foundry/settings.json).`);
  const names = (args.length ? args : readdirSync(ROOT))
    .filter((x) => !x.startsWith('.') && !SKIP.has(x) && existsSync(join(ROOT, x)) && statSync(join(ROOT, x)).isDirectory());
  report(names);
}
