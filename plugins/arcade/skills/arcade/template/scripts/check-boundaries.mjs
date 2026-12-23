#!/usr/bin/env node
// The layout rules that keep parallel work mergeable, checked from the imports.
//   core      imports core and packages only
//   feature   imports its own folder, core and packages
//   scene     imports its own folder, core, packages, and a feature's index
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = resolve('src');
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx|mts)$/.test(name) && !name.endsWith('.d.ts')) files.push(path);
  }
};
walk(root);

// ['features', 'Player', ...] for src/features/Player/x.ts
const parts = (path) => relative(root, path).split(sep);
const zone = (path) => {
  const p = parts(path);
  if (p[0] === 'core') return { kind: 'core' };
  if ((p[0] === 'features' || p[0] === 'scenes') && p.length > 2) return { kind: p[0], name: p[1] };
  return { kind: 'root' };
};

const problems = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const from = zone(file);
  const where = relative(process.cwd(), file);
  for (const m of text.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1] ?? m[2] ?? m[3];
    if (!spec.startsWith('.')) continue; // a package
    const target = resolve(dirname(file), spec);
    if (!target.startsWith(root + sep)) continue; // game.config.ts and the like
    const to = zone(target);
    const tp = parts(target);
    let bad = '';
    if (from.kind === 'core' && to.kind !== 'core') bad = 'core imports core only';
    else if (from.kind === 'features') {
      if (to.kind === 'scenes') bad = 'a feature never imports a scene';
      else if (to.kind === 'features' && to.name !== from.name) bad = 'a feature never imports another feature; talk through core/messages';
    } else if (from.kind === 'scenes') {
      if (to.kind === 'scenes' && to.name !== from.name) bad = 'a scene never imports another scene; use ctx.goto';
      else if (to.kind === 'features' && tp.length > 2 && !(tp.length === 3 && /^index(\.ts)?$/.test(tp[2]))) {
        bad = `a scene imports a feature through its index only (features/${to.name})`;
      }
    }
    if (bad) problems.push(`${where}: imports ${spec} -> ${bad}`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} boundary problem(s)`);
  process.exit(1);
}
console.log(`boundaries ok (${files.length} files)`);
