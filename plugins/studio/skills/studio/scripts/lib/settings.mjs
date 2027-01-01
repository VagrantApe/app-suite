#!/usr/bin/env node
// Where the studio plugin's settings come from, first hit wins:
//   1. the environment: STUDIO_GAMES_DIR, STUDIO_GITHUB_OWNER, STUDIO_COMPANY_NAME, STUDIO_BUNDLE_PREFIX, STUDIO_ART_TOOL
//   2. Claude Code's plugin settings, where it exports them (CLAUDE_PLUGIN_OPTION_<KEY>)
//   3. ~/.config/studio/settings.json
//   4. the default below
//
//   node settings.mjs             every setting, as JSON
//   node settings.mjs games_dir   one value, for shell scripts

import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULTS = {
  games_dir: '~/code/unity',
  github_owner: '',
  art_tool: 'blender',
  company_name: '',
  bundle_prefix: '',
};
const PATHS = new Set(['games_dir']);
const expand = (p) => (p === '~' || p.startsWith('~/') ? join(homedir(), p.slice(1)) : p);
// A setting the client never filled in can arrive as the literal "${user_config.x}".
const usable = (v) => typeof v === 'string' && v.trim() !== '' && !v.includes('${');

export function settings(env = process.env) {
  const file = join(env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'studio', 'settings.json');
  let saved = {};
  if (existsSync(file)) {
    try { saved = JSON.parse(readFileSync(file, 'utf8')); } catch { console.error(`Ignoring ${file}: not valid JSON`); }
  }
  const out = {};
  for (const key of Object.keys(DEFAULTS)) {
    const upper = key.toUpperCase();
    const legacy = key === 'games_dir' ? env.STUDIO_ROOT : undefined;
    const value = [env[`STUDIO_${upper}`], legacy, env[`CLAUDE_PLUGIN_OPTION_${upper}`], saved[key], DEFAULTS[key]].find(usable) ?? '';
    out[key] = PATHS.has(key) ? expand(value.trim()) : value.trim();
  }
  // What art tasks model with: stock Blender unless the owner chose Baku.
  out.art_tool = out.art_tool.toLowerCase() === 'baku' ? 'baku' : 'blender';
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = settings();
  const key = process.argv[2];
  if (key && !(key in all)) { console.error(`Unknown setting ${key}. Known: ${Object.keys(all).join(', ')}`); process.exit(2); }
  console.log(key ? all[key] : JSON.stringify(all, null, 2));
}
