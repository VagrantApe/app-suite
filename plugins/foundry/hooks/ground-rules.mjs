#!/usr/bin/env node
// PreToolUse hook: the hard limits from skills/foundry/references/ground-rules.md.
// Exit 2 blocks the tool call and tells Claude why; exit 0 lets the normal permission rules decide.
//
// Key files in the keys folder are protected in every session. The other limits (production
// releases, force-pushes, deleting branches or repositories, account sign-ups) apply only to a
// session working inside the apps folder, so the plugin stays out of the way everywhere else.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, sep } from 'node:path';
import { settings } from '../skills/foundry/scripts/lib/settings.mjs';

const block = (what) => {
  console.error(`Blocked by ground rules: ${what} This is the owner's step: add it to docs/PIPELINE.md as an @owner item and carry on.`);
  process.exit(2);
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let input;
try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { process.exit(0); }
const { apps_dir: apps, keys_dir: keys } = settings();
const tool = input.tool_name ?? '';
const args = input.tool_input ?? {};
const inside = (dir, p) => p === dir || p.startsWith(dir + sep);
const inApps = typeof input.cwd === 'string' && inside(resolve(apps), resolve(input.cwd));

// The keys folder as it may be written in a command: in full, or from ~ or $HOME.
const home = homedir();
const tail = keys.startsWith(home + sep) ? keys.slice(home.length) : null;
const keysRe = tail ? `(?:${esc(keys)}|(?:~|\\$HOME|\\$\\{HOME\\})${esc(tail)})` : esc(keys);

if (tool === 'Bash') {
  const cmd = String(args.command ?? '');
  const readers = '(?:cat|head|tail|less|more|bat|base64|xxd|od|strings|grep|rg|awk|sed|jq|cp|mv|scp|rsync|curl|open|pbcopy)';
  if (new RegExp(`${readers}\\b[^|;&]*${keysRe}|python3? +-c[^|;&]*${keysRe}|node +-e[^|;&]*${keysRe}|<[ ]*[^ ]*${keysRe}`).test(cmd)) {
    block(`reading or copying a key file in ${keys}.`);
  }
  if (inApps) {
    // Production releases are always the owner's click.
    if (/--track[= ]+production|track[^a-z]*:[^a-z]*"?production|\bpromote\b|--rollout|--release-status[= ]+completed.*production/i.test(cmd)) {
      block('releasing to production or starting a rollout.');
    }
    if (/eas(-cli(@[^ ]+)?)? +submit\b.*--platform[= ]+ios\b.*--non-interactive.*--auto-submit-review|asc .*submit-for-review/.test(cmd)) {
      block('submitting for App Store review.');
    }
    // Repository damage.
    if (/git +push\b.*( -f\b| --force\b| --force-with-lease\b| --delete\b| \+[^ ]+| [^ ]*:[^ /][^ ]*$)/.test(cmd)) {
      block('force-pushing or deleting a remote branch.');
    }
    if (/git +branch\b.* -D\b|gh +repo +(delete|archive)\b/.test(cmd)) {
      block('deleting a branch or repository.');
    }
  }
} else if (['Read', 'Edit', 'Write', 'NotebookEdit'].includes(tool)) {
  const path = String(args.file_path ?? args.notebook_path ?? '');
  if (path && inside(resolve(keys), resolve(path.replace(/^~(?=\/|$)/, home)))) block(`opening a key file in ${keys}.`);
} else if (inApps && /^mcp__(Claude_Browser|claude-in-chrome)__/.test(tool)) {
  // Accounts are created by the owner, never by an agent.
  const url = String(args.url ?? '');
  if (/(sign[-_]?up|register|registration|create[-_]?account|createaccount|accounts\.google\.com\/(signup|lifecycle)|appleid\.apple\.com\/account)/i.test(url)) {
    block(`opening a sign-up or account-creation page (${url}).`);
  }
  const summary = [args.action_summary ?? '', ...(Array.isArray(args.actions) ? args.actions.map((a) => a?.input?.action_summary ?? '') : [])].join(' ');
  if (/password|passcode|sign[- ]?up|create (an |a new )?account|register an? account|api key|secret key|private key/i.test(summary)) {
    block('entering a password or key, or creating an account, in a browser.');
  }
}
process.exit(0);
