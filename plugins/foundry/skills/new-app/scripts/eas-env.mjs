#!/usr/bin/env node
// Sets an online app's EAS environment (production by default) from its .env.local,
// so the store build and the EAS Hosting server get the real values.
//
//   cd <apps>/<app> && node <skills>/new-app/scripts/eas-env.mjs --url https://<site-prefix>-<app>.expo.app [--dry-run]
//
// Which variables: every name in the app's .env.example that has a value in .env.local,
// except local-only ones (emulator hosts, AI_FAKE, EXPO_PUBLIC_USE_EMULATORS,
// EXPO_PUBLIC_EMULATOR_HOST) and RevenueCat Test Store keys (test_…), which close a
// release build. EXPO_PUBLIC_API_URL and PUBLIC_URL become --url. ADMIN_PASSWORD, when
// the app has one, is a new random value (read it at expo.dev → the project → Environment
// variables). server-service-account.json, when present, replaces GOOGLE_SERVICE_ACCOUNT.
// google-services.json and GoogleService-Info.plist go up as file variables.
//
// Visibility: EXPO_PUBLIC_* and plain settings are plaintext; everything else is
// 'sensitive', never 'secret': EAS Hosting silently leaves 'secret' variables out of a
// deploy (learned on Dreamcatcher). Prints names only, never values.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const url = flag('--url');
const environment = flag('--environment') ?? 'production';
const dryRun = args.includes('--dry-run');
if (!url?.startsWith('https://')) {
  console.error('Pass the deployed site: --url https://<site-prefix>-<app>.expo.app');
  process.exit(1);
}
for (const f of ['.env.example', '.env.local']) {
  if (!existsSync(f)) {
    console.error(`No ${f} here: run this from the app folder.`);
    process.exit(1);
  }
}

const parse = (file) => {
  const out = {};
  for (const m of readFileSync(file, 'utf8').matchAll(/^([A-Z][A-Z0-9_]*)=(.*)$/gm)) out[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
  return out;
};
const example = Object.keys(parse('.env.example'));
const local = parse('.env.local');

const LOCAL_ONLY = /^(EXPO_PUBLIC_USE_EMULATORS|EXPO_PUBLIC_EMULATOR_HOST|AI_FAKE|FIRESTORE_EMULATOR_HOST|FIREBASE_STORAGE_EMULATOR_HOST|FIREBASE_AUTH_EMULATOR_HOST)$/;
const PLAIN = /^(EXPO_PUBLIC_.*|PUBLIC_URL|FIREBASE_PROJECT_ID|FIREBASE_STORAGE_BUCKET|DAILY_SPEND_CAP_USD|TESTER_PRO_UNTIL|ADMIN_UID)$/;

const plan = [];
for (const name of example) {
  if (LOCAL_ONLY.test(name)) continue;
  let value = local[name];
  if (name === 'EXPO_PUBLIC_API_URL' || name === 'PUBLIC_URL') value = url;
  if (name === 'ADMIN_PASSWORD') value = randomBytes(18).toString('base64url');
  if (name === 'GOOGLE_SERVICE_ACCOUNT' && existsSync('server-service-account.json')) {
    value = JSON.stringify(JSON.parse(readFileSync('server-service-account.json', 'utf8')));
  }
  if (/^EXPO_PUBLIC_REVENUECAT_/.test(name) && value?.startsWith('test_')) {
    plan.push({ name, skip: 'a Test Store key closes a release build; set the real appl_/goog_ key later' });
    continue;
  }
  if (!value) {
    plan.push({ name, skip: 'no value in .env.local' });
    continue;
  }
  plan.push({ name, value, visibility: PLAIN.test(name) ? 'plaintext' : 'sensitive' });
}
for (const [name, file] of [
  ['GOOGLE_SERVICES_JSON', 'google-services.json'],
  ['GOOGLE_SERVICE_INFO_PLIST', 'GoogleService-Info.plist'],
]) {
  if (existsSync(file)) plan.push({ name, value: file, visibility: 'sensitive', type: 'file' });
}

const base = ['eas-cli@latest', 'env:set', '--environment', environment, '--scope', 'project', '--non-interactive']; // env:set upserts; env:create is deprecated (eas-cli 27.9)
for (const v of plan) {
  if (v.skip) {
    console.log(`skip ${v.name}: ${v.skip}`);
    continue;
  }
  const label = `${v.name} (${v.type ?? v.visibility})`;
  if (dryRun) {
    console.log(`would set ${label}`);
    continue;
  }
  const extra = v.type ? ['--type', v.type] : [];
  execFileSync('npx', [...base, '--name', v.name, '--value', v.value, '--visibility', v.visibility, ...extra], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(`set ${label}`);
}
if (!dryRun && plan.some((v) => v.name === 'ADMIN_PASSWORD' && !v.skip)) {
  console.log('\nADMIN_PASSWORD is new: read it at expo.dev → the project → Environment variables.');
}
