#!/usr/bin/env node
// The arcade conductor's eyes. Reads docs/BOARD.md, git and the running processes
// for every game in the games folder.
//
//   node status.mjs [Game ...]         one block per game
//   node status.mjs owned <Game> <Tn>  files the task's branch changed outside its owns:
//
// The games folder is the games_dir setting (lib/settings.mjs): ARCADE_GAMES_DIR,
// then ~/.config/arcade/settings.json, then ~/code/threejs.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { settings } from './lib/settings.mjs';

const ROOT = settings().games_dir;

const sh = (cmd, args, cwd) => {
  try {
    return execFileSync(cmd, args, { cwd, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const git = (dir, ...args) => sh('git', args, dir);
const cut = (s, n = 110) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function parseBoard(text) {
  const board = { stage: null, waitingOn: '', tasks: [], gates: [], ownerItems: [] };
  let section = '';
  let gateOpen = null; // text of the nearest open gate above the current line
  let last = null;
  let pos = 0;
  for (const line of text.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    let m;
    if ((m = line.match(/^stage:\s*(\S+)/))) board.stage = m[1];
    else if ((m = line.match(/^waiting_on:\s*(.*)$/))) board.waitingOn = m[1].trim();
    else if ((m = line.match(/^##\s+(.*)$/))) { section = m[1].trim(); last = null; }
    else if ((m = line.match(/^- \[([ x~])\]\s+GATE:\s*(.*)$/))) {
      const gate = { text: m[2].trim(), done: m[1] === 'x', section, pos: pos++ };
      board.gates.push(gate);
      if (!gate.done) gateOpen = gate.text;
      last = null;
    } else if ((m = line.match(/^- \[([ x~])\]\s+(T\d+)\s+(.*)$/))) {
      last = {
        id: m[2], text: m[3].trim(), section, behindGate: gateOpen, pos: pos++,
        state: m[1] === 'x' ? 'done' : m[1] === '~' ? 'doing' : 'todo',
        owner: /@owner\b/.test(m[3]), owns: [], needs: [], doneWhen: '', agent: '',
      };
      board.tasks.push(last);
    } else if ((m = line.match(/^- \[ \]\s+(.*@owner.*)$/))) { board.ownerItems.push(m[1].trim()); last = null; }
    else if (last && (m = line.match(/^\s+- (owns|needs|done when|agent):\s*(.*)$/))) {
      const list = m[2].split(',').map((s) => s.trim()).filter(Boolean);
      if (m[1] === 'owns') last.owns = list;
      else if (m[1] === 'needs') last.needs = list;
      else if (m[1] === 'agent') last.agent = m[2].trim();
      else last.doneWhen = m[2].trim();
    }
  }
  return board;
}

// "src/features/Player/**" -> "src/features/Player"
const base = (glob) => glob.replace(/\/?\*.*$/, '').replace(/\/$/, '');
const within = (file, glob) => {
  const b = base(glob);
  return file === b || file.startsWith(`${b}/`);
};
const overlap = (a, b) => a.some((x) => b.some((y) => {
  const [p, q] = [base(x), base(y)];
  return p === q || p.startsWith(`${q}/`) || q.startsWith(`${p}/`);
}));

function classify(board) {
  const byId = new Map(board.tasks.map((t) => [t.id, t]));
  const doing = board.tasks.filter((t) => t.state === 'doing');
  const ready = [];
  const blocked = [];
  for (const t of board.tasks.filter((x) => x.state === 'todo')) {
    const why = [];
    if (t.owner) why.push('@owner');
    if (t.behindGate) why.push(`behind GATE: ${t.behindGate}`);
    const unmet = t.needs.filter((id) => byId.get(id)?.state !== 'done');
    if (unmet.length) why.push(`needs ${unmet.join(', ')}`);
    if (!t.owns.length) why.push('no owns: line');
    const clash = doing.filter((d) => overlap(t.owns, d.owns)).map((d) => d.id);
    if (clash.length) why.push(`shares paths with in-flight ${clash.join(', ')}`);
    (why.length ? blocked : ready).push({ ...t, why });
  }
  return { doing, ready, blocked };
}

function worktrees(dir) {
  const out = git(dir, 'worktree', 'list', '--porcelain');
  const list = [];
  for (const block of out.split('\n\n')) {
    const path = block.match(/^worktree (.*)$/m)?.[1];
    const branch = block.match(/^branch refs\/heads\/(.*)$/m)?.[1];
    if (path && branch?.startsWith('task/')) list.push({ path, branch });
  }
  return list;
}

// Dev servers, preview servers, Playwright browsers, background Blenders and Baku (headless Blender) sessions.
function running() {
  const out = sh('pgrep', ['-fl', 'node .*vite|ms-playwright|Blender.*(--background|-b )|ba-daemon|wrangler']);
  return out.split('\n').filter(Boolean).map((l) => {
    const [pid, ...cmd] = l.split(' ');
    const text = cmd.join(' ');
    const kind = /ms-playwright/.test(text) ? 'browser' : /ba-daemon/.test(text) ? 'baku' : /Blender/.test(text) ? 'blender' : /wrangler/.test(text) ? 'wrangler' : 'vite';
    return { pid, kind, cwd: sh('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn']).split('\n').find((x) => x.startsWith('n'))?.slice(1) ?? '' };
  });
}

function owned(game, id) {
  const dir = join(ROOT, game);
  const board = parseBoard(readFileSync(join(dir, 'docs', 'BOARD.md'), 'utf8'));
  const task = board.tasks.find((t) => t.id.toLowerCase() === id.toLowerCase());
  if (!task) { console.error(`${id} is not on ${game}'s board`); process.exit(2); }
  const branch = git(dir, 'branch', '--list', `task/${id.toLowerCase()}-*`, '--format=%(refname:short)').split('\n')[0];
  if (!branch) { console.error(`no branch task/${id.toLowerCase()}-*`); process.exit(2); }
  const files = git(dir, 'diff', '--name-only', `main...${branch}`).split('\n').filter(Boolean);
  const outside = files.filter((f) => !task.owns.some((g) => within(f, g)));
  console.log(`${branch}: ${files.length} files changed, ${outside.length} outside owns (${task.owns.join(', ') || 'none declared'})`);
  for (const f of outside) console.log(`  outside: ${f}`);
  process.exit(outside.length ? 1 : 0);
}

function report(names) {
  const procs = running();
  let nGames = 0;
  for (const name of names) {
    const dir = join(ROOT, name);
    const boardPath = join(dir, 'docs', 'BOARD.md');
    if (!existsSync(join(dir, 'package.json')) || !existsSync(join(dir, 'src', 'core'))) continue;
    nGames += 1;
    const hasGit = existsSync(join(dir, '.git'));
    const flags = [
      hasGit ? `${git(dir, 'branch', '--show-current')}${git(dir, 'status', '--porcelain') ? ' +uncommitted' : ''}${git(dir, 'remote') ? '' : ', no remote'}` : 'no git',
      `three ${JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dependencies?.three ?? '?'}`,
    ];
    if (!existsSync(boardPath)) { console.log(`\n## ${name}  [no docs/BOARD.md]  ${flags.join(' · ')}`); continue; }
    const board = parseBoard(readFileSync(boardPath, 'utf8'));
    const { doing, ready, blocked } = classify(board);
    console.log(`\n## ${name}  [${board.stage ?? 'no stage'}]  ${flags.join(' · ')}`);
    if (board.waitingOn) console.log(`   waiting on owner: ${board.waitingOn}`);
    const nextGate = board.gates.find((g) => !g.done);
    if (nextGate) {
      const open = board.tasks.filter((t) => t.pos < nextGate.pos && t.state !== 'done').length;
      console.log(`   next gate: ${nextGate.text} (${open ? `${open} tasks open above it` : 'READY for the owner'})`);
    }
    for (const o of board.ownerItems) console.log(`   owner: ${cut(o)}`);
    const trees = hasGit ? worktrees(dir) : [];
    for (const t of doing) {
      const wt = trees.find((w) => w.branch.startsWith(`task/${t.id.toLowerCase()}-`));
      const ahead = wt ? git(dir, 'rev-list', '--count', `main..${wt.branch}`) : '';
      const ed = wt && procs.some((e) => e.cwd === wt.path) ? ', process running' : '';
      console.log(`   in flight: ${t.id} ${cut(t.text, 70)}  ${wt ? `[${wt.branch}, ${ahead} commits${ed}]` : '[NO WORKTREE]'}`);
    }
    for (const w of trees.filter((x) => !doing.some((t) => x.branch.startsWith(`task/${t.id.toLowerCase()}-`)))) {
      console.log(`   stray worktree: ${w.branch} at ${w.path}`);
    }
    for (const t of ready.slice(0, 6)) console.log(`   ready: ${t.id} ${cut(t.text, 70)}${t.agent ? `  (${t.agent})` : ''}`);
    if (ready.length > 6) console.log(`   ready: +${ready.length - 6} more`);
    for (const t of blocked.slice(0, 6)) console.log(`   blocked: ${t.id} ${cut(t.text, 50)}  <- ${t.why.join('; ')}`);
    if (blocked.length > 6) console.log(`   blocked: +${blocked.length - 6} more`);
  }
  console.log(`\n${nGames} games · ${procs.length} processes running${procs.length ? `: ${procs.map((e) => `${e.kind} ${e.pid} ${e.cwd.replace(homedir(), '~')}`).join(', ')}` : ''}`);
}

const args = process.argv.slice(2);
if (args[0] === 'owned') owned(args[1], args[2]);
else {
  const names = (args.length ? args : readdirSync(ROOT)).filter((n) => !n.startsWith('.') && existsSync(join(ROOT, n)) && statSync(join(ROOT, n)).isDirectory());
  report(names);
}
