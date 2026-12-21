import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { codexWorking } from '../server/src/codexPresence.ts'

test('global Codex installer preserves other hooks and reports only overlapping active turns', async t => {
  const home = mkdtempSync(join(tmpdir(), "jay's codex-"))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const file = join(home, 'hooks.json')
  const folder = join(home, 'jayzou-presence')
  const active = join(folder, 'active')
  const existing = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo existing' }] }] } }
  writeFileSync(file, JSON.stringify(existing))
  const install = (...args) => {
    const run = spawnSync(process.execPath, ['scripts/install-codex-presence.mjs', ...args],
      { env: { ...process.env, CODEX_HOME: home }, encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    return JSON.parse(readFileSync(file, 'utf8'))
  }
  const config = install()
  assert.deepEqual(install(), config)
  assert.deepEqual(config.hooks.Stop[0], existing.hooks.Stop[0])
  const send = (event, session = 'private-session', turn = 'private-turn') => {
    const command = config.hooks[event].at(-1).hooks[0].command
    const input = JSON.stringify({
      hook_event_name: event, session_id: session, turn_id: turn, cwd: '/private/project',
      prompt: 'private-question', last_assistant_message: 'private-reply', tool_input: { command: 'private-command' },
    })
    const run = spawnSync('/bin/sh', ['-c', command], { input, cwd: home, encoding: 'utf8' })
    assert.equal(run.status, 0)
    assert.equal(run.stdout, '{}')
    assert.equal(run.stderr, '')
  }
  assert.equal(await codexWorking(folder), false)
  send('UserPromptSubmit')
  const [marker] = readdirSync(active)
  assert.match(marker, /^[a-f0-9]{64}-[a-f0-9]{64}$/)
  assert.equal(statSync(join(active, marker)).size, 0)
  assert.equal(await codexWorking(folder), true)
  assert.equal(await codexWorking(folder, Date.now() + 301_000), false)
  utimesSync(join(active, marker), 1, 1)
  send('PreToolUse')
  assert.equal(await codexWorking(folder), true)
  send('UserPromptSubmit', 'second')
  send('Stop')
  send('PreToolUse')
  assert.equal(await codexWorking(folder), true)
  send('Interrupt', 'second')
  assert.equal(await codexWorking(folder), false)
  send('UserPromptSubmit')
  send('SessionEnd', 'private-session', null)
  assert.deepEqual(readdirSync(active), [])
  assert.deepEqual(install('--remove'), existing)
  assert.equal(await codexWorking(folder), undefined)
})
