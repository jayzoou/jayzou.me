import assert from 'node:assert/strict'
import { sign, generateKeyPairSync } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import { serve } from '@hono/node-server'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { staticKnowledgeStore } from '../src/knowledge.js'

test('signed work unlocks a mood without readers, and midnight alone withdraws it from a live stream', { timeout: 5000 }, async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: Date.parse('2026-12-21T21:59:59+08:00') })
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const app = createApp({
    knowledge: staticKnowledgeStore({ version: 'test', articles: [] }),
    profile: { name: 'test', intro: '', experience: [], education: [], projects: [], skills: [], links: [] },
  }, readConfig({ NODE_ENV: 'production', AI_ENABLED: 'false', AI_USAGE_DB: ':memory:',
    CODEX_PRESENCE_PUBLIC_KEY: publicKey.export({ format: 'der', type: 'spki' }).toString('base64') }), undefined, async () => [])
  const path = '/api/activity'
  async function write(bit: string) {
    const time = Date.now()
    const signature = sign(null, Buffer.from('jayzou.me/presence/v1/' + time + '/' + bit), privateKey)
    const response = await app.request(path + '/presence', {
      method: 'POST', body: bit, headers: { 'Content-Type': 'text/plain', 'Content-Length': '1',
        Authorization: 'Ed25519 ' + time + '.' + signature.toString('base64url') },
    })
    assert.equal(response.status, 204)
  }
  for (let i = 0; i < 240; i++) {
    await write('1')
    t.mock.timers.tick(30_000)
  }
  // No number of readers can complete the last interval themselves.
  assert.equal((await app.request(path)).headers.has('x-cat-daily-mood'), false)
  await write('0')
  const response = await app.request(path, { headers: { Origin: 'http://localhost:5000' } })
  assert.equal(response.headers.get('x-cat-daily-mood'), 'work2')
  assert.match(response.headers.get('access-control-expose-headers') ?? '', /x-cat-daily-mood/i)
  assert.deepEqual(await response.json(), [])
  const stream = await app.request(path, { headers: { Accept: 'text/event-stream' } })
  assert.ok(stream.body)
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  t.after(() => reader.cancel())
  async function presence() {
    for (;;) {
      const { value, done } = await reader.read()
      assert.ok(!done)
      if (value.includes('"working"')) return JSON.parse(value.slice(6))
    }
  }
  assert.deepEqual(await presence(), { working: false, dailyMood: 'work2' })
  t.mock.timers.tick(1000)
  assert.deepEqual(await presence(), { working: false })
  assert.equal((await app.request(path)).headers.has('x-cat-daily-mood'), false)
})

test('the production writer verifies both signed formats and updates a live public reader', { timeout: 18_000 }, async t => {
  let deploying = false
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const encoded = publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
  function api(mode: string, key?: string) {
    return createApp({
      knowledge: staticKnowledgeStore({ version: 'test', articles: [] }),
      profile: { name: 'test', intro: '', experience: [], education: [], projects: [], skills: [], links: [] },
    }, readConfig({ NODE_ENV: mode, AI_ENABLED: 'false', AI_USAGE_DB: ':memory:',
      CODEX_PRESENCE_PUBLIC_KEY: key, ALLOWED_ORIGINS: 'https://www.jayzou.me' }), undefined, async () => [],
    { deploying: async () => deploying })
  }
  const path = '/api/activity/presence'
  for (const disabled of [api('development', encoded), api('production')]) {
    assert.equal((await disabled.request(path, { method: 'POST' })).status, 404)
  }
  const host = serve({ fetch: api('production', encoded).fetch, hostname: '127.0.0.1', port: 0 })
  t.after(() => {
    host.close()
    if ('closeAllConnections' in host) host.closeAllConnections()
  })
  if (!host.listening) await once(host, 'listening')
  const address = host.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port
  const origin = 'https://www.jayzou.me'
  const read = () => fetch(url + '/api/activity', { headers: { Origin: origin } })
  const response = await fetch(url + '/api/activity', { headers: { Origin: origin, Accept: 'text/event-stream' } })
  assert.ok(response.body)
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
  const events = response.body.pipeThrough(new TextDecoderStream()).getReader()
  t.after(() => events.cancel())
  async function indicator() {
    for (;;) {
      const chunk = await events.read()
      assert.ok(!chunk.done)
      const match = chunk.value.match(/data: (\{"working".*\})/)
      if (match) return JSON.parse(match[1] ?? '')
    }
  }
  const start = Date.now()
  const auth = (time: number, bit: string) => 'Ed25519 ' + time + '.' +
    sign(null, Buffer.from('jayzou.me/presence/v1/' + time + '/' + bit), privateKey).toString('base64url')
  const write = (body: string, authorization: string, headers = {}) => fetch(url + path, {
    method: 'POST', body, headers: { 'Content-Type': 'text/plain', authorization, ...headers },
  })
  assert.deepEqual(await indicator(), { working: false })
  assert.equal((await write('1', '')).status, 403)
  assert.equal((await write('1', auth(start, '1'), { Origin: origin })).status, 403)
  assert.equal((await write('0', auth(start, '1'))).status, 403)
  assert.equal((await write('{"cwd":"private"}', auth(start, '1'))).status, 400)
  assert.equal((await write('x', auth(start, 'x'))).status, 400)
  const on = await write('1', auth(start, '1'))
  assert.equal(on.status, 204)
  assert.equal(on.headers.get('x-presence-version'), '2')
  assert.equal(on.headers.get('x-presence-writing'), '1')
  assert.equal(on.headers.get('x-presence-testing'), '1')
  assert.equal(on.headers.get('x-presence-rest'), '1')
  assert.equal(on.headers.has('set-cookie'), false)
  assert.deepEqual(await indicator(), { working: true })
  const snapshot = await read()
  assert.equal(snapshot.headers.get('x-codex-working'), '1')
  assert.match(snapshot.headers.get('cache-control') ?? '', /no-store/)
  assert.deepEqual(await snapshot.json(), [])
  assert.equal((await write('0', auth(Date.now(), '0'))).status, 204)
  assert.deepEqual(await indicator(), { working: false })
  assert.equal((await write('1', auth(start, '1'))).status, 403)
  assert.equal((await read()).headers.get('x-codex-working'), '0')
  const track = { title: '月亮 🎧', artist: '甲/乙' }
  const music = { working: false, track }
  const time = Date.now()
  const body = JSON.stringify(music)
  const signed = 'Ed25519 ' + time + '.' +
    sign(null, Buffer.from('jayzou.me/presence/v2/' + time + '/' + body), privateKey).toString('base64url')
  assert.equal((await write(body.replace('甲', '丙'), signed)).status, 403)
  assert.equal((await write(JSON.stringify({ ...music, track: { ...track, url: 'secret' } }), signed)).status, 400)
  assert.equal((await write(body.replace('甲', 'a'.repeat(161)), signed)).status, 400)
  assert.equal((await write(body, signed)).status, 204)
  assert.deepEqual(await indicator(), music)
  const listening = await read()
  assert.deepEqual(await listening.json(), [])
  assert.deepEqual(JSON.parse(decodeURIComponent(listening.headers.get('x-netease-track') ?? '')), track)
  assert.match(listening.headers.get('cache-control') ?? '', /no-store/)
  // A legacy work-only update must clear the song immediately, even before any other desk event.
  assert.equal((await write('1', auth(Date.now(), '1'))).status, 204)
  assert.deepEqual(await indicator(), { working: true })
  assert.equal((await read()).headers.has('x-netease-track'), false)

  const writing = { working: false, writing: true, track }
  const updated = Date.now()
  const writingSignature = 'Ed25519 ' + updated + '.' +
    sign(null, Buffer.from('jayzou.me/presence/v2/' + updated + '/' + JSON.stringify(writing)), privateKey).toString('base64url')
  assert.equal((await write(JSON.stringify({ ...writing, title: 'private draft' }), writingSignature)).status, 400)
  assert.equal((await write(JSON.stringify({ ...writing, writing: 'secret' }), writingSignature)).status, 400)
  assert.equal((await write(JSON.stringify(writing), writingSignature)).status, 204)
  assert.deepEqual(await indicator(), writing)
  const desk = await read()
  assert.equal(desk.headers.get('x-blog-writing'), '1')
  assert.equal(desk.headers.get('x-codex-working'), '0')
  assert.deepEqual(await desk.json(), [])
  const testing = { working: true, writing: true, task: 'testing', track }
  const at = Date.now()
  const signature = 'Ed25519 ' + at + '.' +
    sign(null, Buffer.from('jayzou.me/presence/v2/' + at + '/' + JSON.stringify(testing)), privateKey).toString('base64url')
  assert.equal((await write(JSON.stringify({ ...testing, task: 'deploying' }), signature)).status, 400)
  assert.equal((await write(JSON.stringify({ ...testing, command: 'private' }), signature)).status, 400)
  assert.equal((await write(JSON.stringify(testing), signature)).status, 204)
  assert.deepEqual(await indicator(), testing)
  deploying = true
  assert.deepEqual(await indicator(), { ...testing, task: 'deploying' })
  assert.equal((await read()).headers.get('x-desk-task'), 'deploying')
  deploying = false
  assert.deepEqual(await indicator(), testing)
  assert.equal((await read()).headers.get('x-desk-task'), 'testing')
  const cat = { working: false, pose: 'nap' }
  const when = Date.now()
  const catSignature = 'Ed25519 ' + when + '.' +
    sign(null, Buffer.from('jayzou.me/presence/v2/' + when + '/' + JSON.stringify(cat)), privateKey).toString('base64url')
  for (const extra of [{ pose: 'away' }, { idleSince: when }, { duration: 123 }, { working: true }, { track }]) {
    assert.equal((await write(JSON.stringify({ ...cat, ...extra }), catSignature)).status, 400)
  }
  assert.equal((await write(JSON.stringify(cat), catSignature)).status, 204)
  assert.deepEqual(await indicator(), cat)
  assert.equal((await read()).headers.get('x-cat-pose'), 'nap')
  assert.equal((await write('1', auth(Date.now(), '1'))).status, 204)
  assert.deepEqual(await indicator(), { working: true })
  assert.equal((await read()).headers.has('x-netease-track'), false)
  assert.equal((await read()).headers.has('x-blog-writing'), false)
  assert.equal((await read()).headers.has('x-desk-task'), false)
  assert.equal((await read()).headers.has('x-cat-pose'), false)
  assert.equal((await write(body, signed)).status, 403)
})
