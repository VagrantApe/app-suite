import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const hook = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks', 'ground-rules.mjs')
const root = mkdtempSync(join(tmpdir(), 'ground-rules-'))
const apps = join(root, 'apps')
const keys = join(root, 'keys')
const app = join(apps, 'trail_log')
mkdirSync(app, { recursive: true })
mkdirSync(keys)

// Runs the hook as Claude Code does: the tool call as JSON on stdin. Returns the exit status.
function run(tool_name, tool_input, cwd = app) {
  const env = { ...process.env, FOUNDRY_APPS_DIR: apps, FOUNDRY_KEYS_DIR: keys, XDG_CONFIG_HOME: join(root, 'config') }
  const r = spawnSync('node', [hook], { input: JSON.stringify({ tool_name, tool_input, cwd }), env, encoding: 'utf8' })
  return { status: r.status, stderr: r.stderr }
}
const bash = (command, cwd) => run('Bash', { command }, cwd)

test('ordinary work in an app is let through', () => {
  for (const c of ['npm run check', 'git push origin task/t1-log-screen', 'git push -u origin main', 'git branch -d task/t1-log-screen',
    'npx eas-cli@latest submit -p android --profile production', `python3 scripts/play-products.py --key ${keys}/play-service-account.json --dry-run`]) {
    assert.equal(bash(c).status, 0, c)
  }
})

test('releases, force-pushes and deletions are blocked inside the apps folder', () => {
  for (const c of ['git push --force origin main', 'git push -f', 'git push origin --delete task/t1', 'git push origin :task/t1',
    'git branch -D task/t1-log-screen', 'gh repo delete me/trail_log --yes', 'gh repo archive me/trail_log',
    'python3 scripts/release.py --track production', 'fastlane supply --rollout 0.1']) {
    const r = bash(c)
    assert.equal(r.status, 2, c)
    assert.match(r.stderr, /^Blocked by ground rules: /)
  }
})

test('the same commands are left alone outside the apps folder', () => {
  for (const c of ['git push --force origin main', 'git branch -D old', 'gh repo delete me/thing --yes']) assert.equal(bash(c, root).status, 0, c)
})

test('a folder that only starts with the apps folder name is outside it', () => {
  mkdirSync(`${apps}-other`, { recursive: true })
  assert.equal(bash('git push --force origin main', `${apps}-other`).status, 0)
})

test('key files cannot be read or copied, from any folder', () => {
  for (const cwd of [app, root]) {
    assert.equal(bash(`cat ${keys}/play-service-account.json`, cwd).status, 2)
    assert.equal(bash(`cp ${keys}/AuthKey_ABC.p8 /tmp/x`, cwd).status, 2)
    assert.equal(run('Read', { file_path: `${keys}/play-service-account.json` }, cwd).status, 2)
    assert.equal(run('Edit', { file_path: `${keys}/play-service-account.json` }, cwd).status, 2)
  }
  assert.equal(run('Read', { file_path: join(app, 'app.json') }).status, 0)
  assert.equal(run('Read', { file_path: `${keys}-backup/notes.md` }).status, 0)
})

test('sign-up pages and password entry are blocked in a browser', () => {
  assert.equal(run('mcp__claude-in-chrome__navigate', { url: 'https://accounts.google.com/signup' }).status, 2)
  assert.equal(run('mcp__claude-in-chrome__computer', { action_summary: 'Type the password into the field' }).status, 2)
  assert.equal(run('mcp__claude-in-chrome__navigate', { url: 'https://play.google.com/console' }).status, 0)
})

test('input that is not JSON never blocks', () => {
  const r = spawnSync('node', [hook], { input: 'not json', encoding: 'utf8' })
  assert.equal(r.status, 0)
})
