import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

// The lanes are shared by every conductor on the machine, so each plugin ships
// the same lane.mjs and they all write to one folder.
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const copy = (plugin) => join(root, 'plugins', plugin, 'skills', plugin, 'scripts', 'lane.mjs')
const lane = (dir, session, ...args) => spawnSync(process.execPath, [copy('studio'), ...args],
  { encoding: 'utf8', env: { ...process.env, LANE_DIR: dir, LANE_SESSION_PID: String(session) } })
const sleeper = () => spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' })

test('the three plugins ship the same lane script', () => {
  const studio = readFileSync(copy('studio'), 'utf8')
  for (const plugin of ['arcade', 'foundry']) assert.equal(readFileSync(copy(plugin), 'utf8'), studio, plugin)
})

test('a lane is taken once, is busy for another session, and is freed by its holder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lanes-'))
  const other = sleeper()
  try {
    assert.equal(lane(dir, process.pid, 'take', 'device', 'Hopper T3').status, 0)
    assert.match(lane(dir, process.pid, 'take', 'device', 'Hopper T3').stdout, /already yours/)
    const busy = lane(dir, other.pid, 'take', 'device', 'Other T1')
    assert.equal(busy.status, 1)
    assert.match(busy.stdout, /busy: the device lane is full \(1\)\n {2}device: Hopper T3, held by the session in /)
    assert.equal(lane(dir, other.pid, 'free', 'device').stdout, '')
    assert.match(lane(dir, process.pid, 'free', 'device', 'Hopper T3').stdout, /freed: device for Hopper T3/)
    assert.equal(lane(dir, other.pid, 'take', 'device', 'Other T1').status, 0)
  } finally { other.kill() }
})

test('four Editors, two while a build is held, and nothing is left but the holds', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lanes-'))
  for (const n of [1, 2]) assert.equal(lane(dir, process.pid, 'take', 'editor', `G T${n}`).status, 0)
  assert.equal(lane(dir, process.pid, 'take', 'build', 'G T9').status, 0)
  assert.match(lane(dir, process.pid, 'take', 'editor', 'G T3').stdout, /full \(2\)/)
  lane(dir, process.pid, 'free', 'build')
  for (const n of [3, 4]) assert.equal(lane(dir, process.pid, 'take', 'editor', `G T${n}`).status, 0)
  assert.match(lane(dir, process.pid, 'take', 'editor', 'G T5').stdout, /full \(4\)/)
  assert.deepEqual(readdirSync(dir).sort(), ['editor.1', 'editor.2', 'editor.3', 'editor.4'])
})

test('a hold ends with the session that took it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lanes-'))
  const gone = sleeper()
  assert.equal(lane(dir, gone.pid, 'take', 'device', 'Gone T1').status, 0)
  assert.equal(lane(dir, process.pid, 'take', 'device', 'Mine T1').status, 1)
  await new Promise((done) => { gone.on('exit', done); gone.kill() })
  assert.equal(lane(dir, process.pid, 'take', 'device', 'Mine T1').status, 0)
  assert.match(lane(dir, process.pid, 'list').stdout, /device: Mine T1/)
})

test('an unknown lane or command is a usage error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lanes-'))
  assert.equal(lane(dir, process.pid, 'take', 'gpu', 'x').status, 2)
  assert.equal(lane(dir, process.pid).status, 2)
})
