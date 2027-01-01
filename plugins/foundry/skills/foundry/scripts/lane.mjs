#!/usr/bin/env node
// lane: the lanes every conductor session on this machine shares (studio, foundry, arcade).
// One phone and one adb, one player build at a time, and a fixed number of headless
// Editors, however many sessions are open. Without it, three sessions each count
// their own four Editors and their own device lane.
//
//   node lane.mjs take <device|build|editor> <label>   exit 0 taken (or already yours), 1 busy
//   node lane.mjs free <device|build|editor> [label]   frees yours; without a label, all yours in that lane
//   node lane.mjs list                                 who holds what, and for how long
//
// A hold belongs to the Claude Code session that took it and ends with that session:
// holds of a session that is gone are swept on every call.
//
// The holds are small files in one folder that all three plugins share:
//   $LANE_DIR, else $XDG_STATE_HOME/app-suite/lanes, else ~/.local/state/app-suite/lanes
//   (%LOCALAPPDATA%\app-suite\lanes on Windows)
// The same file ships in each plugin; keep the copies identical.

import { execFileSync } from 'node:child_process';
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CAPS = { device: () => 1, build: () => 1, editor: (held) => (held('build').length ? 2 : 4) };
const windows = process.platform === 'win32';
const env = process.env;
const dir = env.LANE_DIR
  || join(env.XDG_STATE_HOME || (windows && env.LOCALAPPDATA) || join(homedir(), '.local', 'state'), 'app-suite', 'lanes');

const die = (msg) => { console.error(`lane: ${msg}`); process.exit(2); };
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
const leaf = (p) => p.split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, '');

// Every process on the machine: pid -> { ppid, command, args }. Empty when the
// system will not list them; the callers then fall back to what they can know.
function processes() {
  const table = new Map();
  try {
    if (windows) {
      const out = run('powershell', ['-NoProfile', '-Command',
        'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress']);
      for (const p of [].concat(JSON.parse(out))) {
        table.set(p.ProcessId, { ppid: p.ParentProcessId, command: p.Name || '', args: p.CommandLine || '' });
      }
    } else {
      const rows = (field) => run('ps', ['-A', '-o', `pid=,ppid=,${field}=`]).split('\n')
        .map((line) => line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean);
      for (const [, pid, ppid, command] of rows('comm')) table.set(+pid, { ppid: +ppid, command: command.trim(), args: '' });
      for (const [, pid, , args] of rows('args')) if (table.has(+pid)) table.get(+pid).args = args.trim();
    }
  } catch { table.clear(); }
  return table;
}

// A Claude Code session: the native binary, or node (or bun) running its cli.
function isSession(p) {
  const name = leaf(p.command);
  if (name === 'claude') return true;
  if (!/^(node|nodejs|bun)$/.test(name)) return false;
  const script = p.args.split(/\s+/).slice(1).find((a) => !a.startsWith('-')) ?? '';
  return /(^|[\\/])claude(\.[cm]?js)?$/i.test(script) || /claude-code[\\/].*cli\.[cm]?js$/i.test(script);
}

// The session this call runs inside: the nearest ancestor that is one.
function session(table) {
  const forced = Number(env.LANE_SESSION_PID);
  if (forced && alive(forced)) return forced;
  for (let pid = process.ppid, n = 0; pid > 1 && n < 64; n++) {
    const p = table.get(pid);
    if (!p) break;
    if (isSession(p)) return pid;
    pid = p.ppid;
  }
  const hinted = Number(env.CLAUDE_PID); // Claude Code sets this in the shells it starts
  return hinted && alive(hinted) ? hinted : 0;
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}
// A hold is live while its session's process is still there and still the same program
// (a pid can be handed to something else once its process has gone).
const live = (hold, table) => alive(hold.pid)
  && (table.size === 0 || !hold.command || table.get(hold.pid)?.command === hold.command);

const names = (lane) => readdirSync(dir).filter((f) => new RegExp(`^${lane}\\.\\d+$`).test(f)).sort();
function read(name) {
  try { return JSON.parse(readFileSync(join(dir, name), 'utf8')); } catch { return null; }
}
const held = (lane) => names(lane).map((name) => ({ name, ...read(name) })).filter((h) => h.pid);

function sweep(table) {
  for (const name of names('(?:device|build|editor)')) {
    const path = join(dir, name);
    const hold = read(name);
    try {
      if (hold?.pid ? !live(hold, table) : Date.now() - statSync(path).mtimeMs > 60_000) rmSync(path, { force: true });
    } catch { /* another call removed it first */ }
  }
}

const cap = (lane) => (CAPS[lane] ?? (() => die(`unknown lane '${lane}' (device, build, editor)`)))(held);
const show = (lane) => held(lane).map((h) =>
  `  ${lane}: ${h.label}, held by the session in ${h.folder || '(unknown folder)'} for ${Math.floor((Date.now() - h.since) / 60_000)} min`);

const [cmd, lane, label] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const table = processes();
sweep(table);
const me = session(table);

if (cmd === 'list') {
  const lines = Object.keys(CAPS).flatMap(show);
  console.log(lines.length ? lines.join('\n') : '  every lane is free');
} else if (cmd === 'take') {
  if (!lane || !label) die('usage: lane take <device|build|editor> <label>');
  if (!me) die('take a lane from inside a Claude Code session (or set LANE_SESSION_PID to the pid that owns the hold)');
  const n = cap(lane);
  if (held(lane).some((h) => h.pid === me && h.label === label)) {
    console.log(`taken: ${lane} for ${label} (already yours)`);
    process.exit(0);
  }
  if (held(lane).length < n) {
    // Written whole to one side, then linked into place: a link fails when the slot
    // is taken, so two sessions can never both get it, and no one reads half a file.
    const draft = join(dir, `.draft.${process.pid}`);
    writeFileSync(draft, JSON.stringify({ pid: me, command: table.get(me)?.command ?? '', label, since: Date.now(), folder: process.cwd() }));
    let got = false;
    for (let i = 1; i <= n && !got; i++) {
      try { linkSync(draft, join(dir, `${lane}.${i}`)); got = true; } catch { /* that slot is taken */ }
    }
    rmSync(draft, { force: true });
    if (got) {
      console.log(`taken: ${lane} for ${label}`);
      process.exit(0);
    }
  }
  console.log([`busy: the ${lane} lane is full (${n})`, ...show(lane)].join('\n'));
  process.exit(1);
} else if (cmd === 'free') {
  if (!lane) die('usage: lane free <device|build|editor> [label]');
  cap(lane);
  for (const h of held(lane)) {
    if (h.pid === me && (!label || h.label === label)) {
      rmSync(join(dir, h.name), { force: true });
      console.log(`freed: ${lane} for ${h.label}`);
    }
  }
} else {
  die('usage: lane take|free|list');
}
