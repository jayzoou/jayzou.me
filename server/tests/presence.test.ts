import assert from 'node:assert/strict'
import { sign, generateKeyPairSync } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import { serve } from '@hono/node-server'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { staticKnowledgeStore } from '../src/knowledge.js'

test('the production writer verifies both signed formats and updates a live public reader', { timeout: 12_000 }, async t => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const encoded = publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
  function api(mode: string, key?: string) {
    return createApp({
      knowledge: staticKnowledgeStore({ version: 'test', articles: [] }),
      profile: { name: 'test', intro: '', experience: [], education: [], projects: [], skills: [], links: [] },
    }, readConfig({ NODE_ENV: mode, AI_ENABLED: 'false', AI_USAGE_DB: ':memory:',
      CODEX_PRESENCE_PUBLIC_KEY: key, ALLOWED_ORIGINS: 'https://www.jayzou.me' }), undefined, async () => [])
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
  assert.equal((await write('1', auth(Date.now(), '1'))).status, 204)
  assert.deepEqual(await indicator(), { working: true })
  assert.equal((await read()).headers.has('x-netease-track'), false)
  assert.equal((await write(body, signed)).status, 403)
})
