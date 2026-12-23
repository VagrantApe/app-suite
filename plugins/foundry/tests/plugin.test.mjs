import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { settings } from '../skills/foundry/scripts/lib/settings.mjs'

const plugin = join(dirname(fileURLToPath(import.meta.url)), '..')
const repo = join(plugin, '..', '..')
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

test('the marketplace lists the plugin at its folder', () => {
  const entry = read(join(repo, '.claude-plugin', 'marketplace.json')).plugins.find((p) => p.name === 'foundry')
  assert.equal(entry?.source, './plugins/foundry')
  assert.equal(read(join(plugin, '.claude-plugin', 'plugin.json')).name, 'foundry')
})

test('every setting the manifest offers is one the scripts read', () => {
  const offered = Object.keys(read(join(plugin, '.claude-plugin', 'plugin.json')).userConfig).sort()
  assert.deepEqual(offered, Object.keys(settings({})).sort())
})

test('settings: the environment wins, then the defaults, and ~ is expanded', () => {
  const env = { XDG_CONFIG_HOME: '/nonexistent' }
  assert.equal(settings(env).apps_dir, join(homedir(), 'code', 'expo'))
  assert.equal(settings({ ...env, FOUNDRY_APPS_DIR: '~/apps' }).apps_dir, join(homedir(), 'apps'))
  assert.equal(settings({ ...env, CLAUDE_PLUGIN_OPTION_BUNDLE_PREFIX: 'com.me' }).bundle_prefix, 'com.me')
  assert.equal(settings({ ...env, FOUNDRY_BUNDLE_PREFIX: '${user_config.bundle_prefix}' }).bundle_prefix, '')
})

test('every agent a task can name exists', () => {
  const agents = readdirSync(join(plugin, 'agents')).map((f) => f.replace(/\.md$/, ''))
  const table = readFileSync(join(plugin, 'skills', 'foundry', 'SKILL.md'), 'utf8')
  for (const name of table.matchAll(/^\| `([a-z-]+)` \| (?:Opus|Sonnet) \|/gm)) assert.ok(agents.includes(name[1]), name[1])
  assert.equal(agents.length, 8)
})

test('nothing in the plugin points at the author\'s machine', () => {
  const personal = /vagrantape(?!\/app-suite)|~\/\.claude\/|\/Users\/|~\/code\/expo\/[a-z_]/i
  const text = /\.(md|mjs|js|ts|tsx|json|sh|py|html|kt|gradle|xml)$/
  for (const file of walk(plugin).filter((f) => text.test(f) && !f.includes('/tests/'))) {
    const hit = readFileSync(file, 'utf8').split('\n').find((line) => personal.test(line.replace(/github\.com\/VagrantApe/g, '')))
    assert.equal(hit, undefined, `${file}: ${hit}`)
  }
})

test('files a reference names exist', () => {
  for (const p of ['skills/new-app/kit/docs/PIPELINE.md', 'skills/new-app/kit/plugins/with-optional-portrait.js',
    'skills/foundry/references/store-rules.md', 'skills/new-app/scripts/create-app.sh', 'skills/new-app/scripts/check-kit.sh']) {
    assert.ok(existsSync(join(plugin, p)), p)
  }
})
