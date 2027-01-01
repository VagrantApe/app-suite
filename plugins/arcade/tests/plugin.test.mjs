import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { settings } from '../skills/arcade/scripts/lib/settings.mjs'

const plugin = join(dirname(fileURLToPath(import.meta.url)), '..')
const skill = join(plugin, 'skills', 'arcade')
const repo = join(plugin, '..', '..')
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

test('the marketplace lists the plugin at its folder', () => {
  const entry = read(join(repo, '.claude-plugin', 'marketplace.json')).plugins.find((p) => p.name === 'arcade')
  assert.equal(entry?.source, './plugins/arcade')
  assert.equal(read(join(plugin, '.claude-plugin', 'plugin.json')).name, 'arcade')
})

test('every setting the manifest offers is one the scripts read', () => {
  const offered = Object.keys(read(join(plugin, '.claude-plugin', 'plugin.json')).userConfig).sort()
  assert.deepEqual(offered, Object.keys(settings({})).sort())
})

test('settings: the environment wins, then the defaults, and ~ is expanded', () => {
  const env = { XDG_CONFIG_HOME: '/nonexistent' }
  assert.equal(settings(env).games_dir, join(homedir(), 'code', 'threejs'))
  assert.equal(settings({ ...env, ARCADE_GAMES_DIR: '~/games' }).games_dir, join(homedir(), 'games'))
  assert.equal(settings({ ...env, ARCADE_PAGES_PROJECT: '${user_config.pages_project}' }).pages_project, '')
})

test('the art tool is blender unless the owner chose baku', () => {
  const env = { XDG_CONFIG_HOME: '/nonexistent' }
  assert.equal(settings(env).art_tool, 'blender')
  assert.equal(settings({ ...env, ARCADE_ART_TOOL: 'Baku' }).art_tool, 'baku')
  assert.equal(settings({ ...env, ARCADE_ART_TOOL: 'maya' }).art_tool, 'blender')
  assert.equal(settings({ ...env, CLAUDE_PLUGIN_OPTION_ART_TOOL: '${user_config.art_tool}' }).art_tool, 'blender')
})

test('every agent in the crew table exists', () => {
  const agents = readdirSync(join(plugin, 'agents')).map((f) => f.replace(/\.md$/, ''))
  const table = readFileSync(join(skill, 'SKILL.md'), 'utf8')
  for (const name of table.matchAll(/^\| `([a-z-]+)` \| (?:Opus|Sonnet) \|/gm)) assert.ok(agents.includes(name[1]), name[1])
  assert.equal(agents.length, 5)
})

test('the packs are pinned to full commits and none is shipped', () => {
  const { packs } = read(join(skill, 'packs.lock.json'))
  assert.equal(packs.length, 3)
  for (const p of packs) {
    assert.match(p.commit, /^[0-9a-f]{40}$/, p.name)
    assert.match(p.repo, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\.git$/, p.name)
  }
  assert.equal(existsSync(join(skill, 'vendor')), false)
  const pins = readFileSync(join(skill, 'references', 'skills.md'), 'utf8')
  for (const p of packs) assert.ok(pins.includes(`\`${p.commit.slice(0, 7)}\``), `${p.name} pin is in skills.md`)
})

test('fetch-packs --check reports missing packs without fetching', () => {
  const root = mkdtempSync(join(tmpdir(), 'arcade-packs-'))
  const r = spawnSync('bash', [join(skill, 'scripts', 'fetch-packs.sh'), '--root', root, '--check'], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.equal((r.stdout.match(/^missing /gm) ?? []).length, 3)
  assert.equal(existsSync(join(root, '.packs')), false)
})

test('the MCP server is the public three.js guides server, with no credentials', () => {
  const { mcpServers } = read(join(plugin, '.mcp.json'))
  assert.deepEqual(mcpServers, { threejsresources: { type: 'http', url: 'https://threejsresources.com/api/mcp' } })
})

test('nothing in the plugin points at the author\'s machine', () => {
  const personal = /vagrant|~\/\.claude\/|\/Users\/|squarespace/i
  const text = /\.(md|mjs|js|ts|json|sh|html|css|patch)$/
  for (const file of walk(plugin).filter((f) => text.test(f) && !f.includes('/tests/plugin.test.mjs'))) {
    const hit = readFileSync(file, 'utf8').split('\n').find((line) => personal.test(line.replace(/github\.com\/VagrantApe|VagrantApe\/app-suite/g, '')))
    assert.equal(hit, undefined, `${file}: ${hit}`)
  }
})
