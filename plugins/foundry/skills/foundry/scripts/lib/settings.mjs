#!/usr/bin/env node
// Where the foundry plugin's settings come from, first hit wins:
//   1. the environment: FOUNDRY_APPS_DIR, FOUNDRY_KEYS_DIR, FOUNDRY_BUNDLE_PREFIX, FOUNDRY_GITHUB_OWNER, FOUNDRY_SITE_PREFIX
//   2. Claude Code's plugin settings, where it exports them (CLAUDE_PLUGIN_OPTION_<KEY>)
//   3. ~/.config/foundry/settings.json
//   4. the default below
//
//   node settings.mjs            every setting, as JSON
//   node settings.mjs apps_dir   one value, for shell scripts

import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULTS = {
  apps_dir: '~/code/expo',
  keys_dir: '~/.config/foundry/keys',
  bundle_prefix: '',
  github_owner: '',
  site_prefix: '',
};
const PATHS = new Set(['apps_dir', 'keys_dir']);
const expand = (p) => (p === '~' || p.startsWith('~/') ? join(homedir(), p.slice(1)) : p);
// A setting the client never filled in can arrive as the literal "${user_config.x}".
const usable = (v) => typeof v === 'string' && v.trim() !== '' && !v.includes('${');

export function settings(env = process.env) {
  const file = join(env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'foundry', 'settings.json');
  let saved = {};
  if (existsSync(file)) {
    try { saved = JSON.parse(readFileSync(file, 'utf8')); } catch { console.error(`Ignoring ${file}: not valid JSON`); }
  }
  const out = {};
  for (const key of Object.keys(DEFAULTS)) {
    const upper = key.toUpperCase();
    const legacy = key === 'apps_dir' ? env.FOUNDRY_ROOT : undefined;
    const value = [env[`FOUNDRY_${upper}`], legacy, env[`CLAUDE_PLUGIN_OPTION_${upper}`], saved[key], DEFAULTS[key]].find(usable) ?? '';
    out[key] = PATHS.has(key) ? expand(value.trim()) : value.trim();
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = settings();
  const key = process.argv[2];
  if (key && !(key in all)) { console.error(`Unknown setting ${key}. Known: ${Object.keys(all).join(', ')}`); process.exit(2); }
  console.log(key ? all[key] : JSON.stringify(all, null, 2));
}
