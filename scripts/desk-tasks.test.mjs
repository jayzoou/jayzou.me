import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { deployingActive, testingActive } from '../server/src/deskTasks.ts'

test('concurrent check shells only report while alive, including failure and interruption', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'desk-tests-'))
  const folder = join(cwd, 'build/.desk-tests')
  t.after(() => rm(cwd, { recursive: true, force: true }))
  async function start(extra = {}) {
    const child = spawn('sh', ['-c', '"$1" "$2" && echo ready && read status && exit "$status"',
      'check', process.execPath, resolve('scripts/mark-testing.mjs')], { cwd, env: { ...process.env, CI: '', BLOG_TASKS: '', ...extra } })
    const exit = once(child, 'exit')
    t.after(() => child.kill())
    const ready = once(child.stdout, 'data').then(([line]) => line.toString().trim())
    assert.equal(await Promise.race([ready, exit]), 'ready')
    return { child, exit }
  }
  assert.equal(await testingActive(folder), false)
  const first = await start()
  const second = await start()
  assert.equal(await testingActive(folder), true)
  assert.equal((await readdir(folder)).length, 2)
  first.child.stdin.end('1\n')
  assert.equal((await first.exit)[0], 1)
  assert.equal(await testingActive(folder), true)
  second.child.kill('SIGTERM')
  await second.exit
  assert.equal(await testingActive(folder), false)
  assert.deepEqual(await readdir(folder), [])
  const disabled = await start({ BLOG_TASKS: 'false' })
  assert.equal(await testingActive(folder), false)
  disabled.child.stdin.end('0\n')
  assert.equal((await disabled.exit)[0], 0)
})

test('deployment is bounded even if the service restarts or the switch is killed', async t => {
  const root = await mkdtemp(join(tmpdir(), 'desk-switch-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const flag = join(root, '.deploying')
  assert.equal(await deployingActive(flag), false)
  await writeFile(flag, '')
  const started = new Date(Date.now() - 1000)
  await utimes(flag, started, started)
  assert.equal(await deployingActive(flag), true)
  const stale = new Date(Date.now() - 12 * 60_000)
  await utimes(flag, stale, stale)
  assert.equal(await deployingActive(flag), false)
  await rm(flag)
  assert.equal(await deployingActive(flag), false)
})
