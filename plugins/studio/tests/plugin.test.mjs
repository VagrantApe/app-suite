import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { settings } from '../skills/studio/scripts/lib/settings.mjs'

const plugin = join(dirname(fileURLToPath(import.meta.url)), '..')
const skill = join(plugin, 'skills', 'studio')
const repo = join(plugin, '..', '..')
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

test('the marketplace lists the plugin at its folder', () => {
  const entry = read(join(repo, '.claude-plugin', 'marketplace.json')).plugins.find((p) => p.name === 'studio')
  assert.equal(entry?.source, './plugins/studio')
  assert.equal(read(join(plugin, '.claude-plugin', 'plugin.json')).name, 'studio')
})

test('every setting the manifest offers is one the scripts read', () => {
  const offered = Object.keys(read(join(plugin, '.claude-plugin', 'plugin.json')).userConfig).sort()
  assert.deepEqual(offered, Object.keys(settings({})).sort())
})

test('settings: the environment wins, then the defaults, and ~ is expanded', () => {
  const env = { XDG_CONFIG_HOME: '/nonexistent' }
  assert.equal(settings(env).games_dir, join(homedir(), 'code', 'unity'))
  assert.equal(settings({ ...env, STUDIO_GAMES_DIR: '~/games' }).games_dir, join(homedir(), 'games'))
  assert.equal(settings({ ...env, STUDIO_COMPANY_NAME: '${user_config.company_name}' }).company_name, '')
})

test('the art tool is blender unless the owner chose baku', () => {
  const env = { XDG_CONFIG_HOME: '/nonexistent' }
  assert.equal(settings(env).art_tool, 'blender')
  assert.equal(settings({ ...env, STUDIO_ART_TOOL: 'Baku' }).art_tool, 'baku')
  assert.equal(settings({ ...env, STUDIO_ART_TOOL: 'maya' }).art_tool, 'blender')
  assert.equal(settings({ ...env, CLAUDE_PLUGIN_OPTION_ART_TOOL: '${user_config.art_tool}' }).art_tool, 'blender')
})

test('every agent in the crew table exists', () => {
  const agents = readdirSync(join(plugin, 'agents')).map((f) => f.replace(/\.md$/, ''))
  const table = readFileSync(join(skill, 'SKILL.md'), 'utf8')
  for (const name of table.matchAll(/^\| `([a-z-]+)` \| (?:Opus|Sonnet) \|/gm)) assert.ok(agents.includes(name[1]), name[1])
  assert.equal(agents.length, 5)
})

test('nothing in the plugin points at the author\'s machine', () => {
  const personal = /vagrant|\/Users\/|squarespace/i
  const text = /\.(md|mjs|json|sh|cs|asmdef)$/
  for (const file of walk(plugin).filter((f) => text.test(f) && !f.includes('/tests/plugin.test.mjs'))) {
    const hit = readFileSync(file, 'utf8').split('\n').find((line) => personal.test(line.replace(/github\.com\/VagrantApe|VagrantApe\/app-suite/g, '')))
    assert.equal(hit, undefined, `${file}: ${hit}`)
  }
})
