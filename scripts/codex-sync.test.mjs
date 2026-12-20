import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import test from 'node:test'
import { createPublisher, publish } from './codex-publisher.mjs'
import { createPublicPresence } from '../server/src/publicPresence.ts'

test('single-bit signed updates expire, reject old or modified updates and contain no Hook input', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  let now = Date.now()
  const server = createPublicPresence(publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), () => now)
  const capture = async (working, at = now) => {
    let auth
    await publish(privateKey, working, async (url, options) => {
      assert.equal(url, 'https://myapi.jayzou.me/api/activity/presence')
      assert.equal(options.body, working ? '1' : '0')
      assert.deepEqual(Object.keys(options.headers).sort(), ['Authorization', 'Content-Type'])
      assert.equal(options.redirect, 'error')
      assert.equal(options.credentials, 'omit')
      auth = options.headers.Authorization
      return new Response(null, { status: 204 })
    }, at)
    return auth
  }
  const active = await capture(true)
  assert.equal(server.read().working, false)
  assert.equal(server.publish(active, '0'), false)
  assert.equal(server.publish(await capture(true, now - 31_000), '1'), false)
  assert.equal(server.publish(await capture(true, now + 31_000), '1'), false)
  assert.equal(server.publish(active, '1'), true)
  assert.equal(server.read().working, true)
  now += 5000
  assert.equal(server.publish(await capture(false), '0'), true)
  assert.equal(server.publish(active, '1'), false)
  assert.equal(server.read().working, false)
  now += 5
  assert.equal(server.publish(await capture(true), '1'), true)
  now += 89_999
  assert.equal(server.read().working, true)
  now++
  assert.equal(server.read().working, false)
})

test('idle stays silent, repeated tools share one heartbeat and reconnect sends only the latest state', async () => {
  const writes = []
  let now = 0, offline = false
  const sync = createPublisher(async working => {
    writes.push(working)
    if (offline) throw new Error('offline')
  }, () => now)
  await sync(false)
  await sync(true)
  now += 29_999
  await sync(true)
  assert.deepEqual(writes, [true])
  now++
  await sync(true)
  await sync(false)
  await sync(false)
  assert.deepEqual(writes, [true, true, false])
  offline = true
  await assert.rejects(sync(true))
  offline = false
  await sync(false)
  assert.deepEqual(writes, [true, true, false, true, false])
})

test('music only publishes a signed title and artist, expires independently and clears on pause', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  let now = Date.now()
  const server = createPublicPresence(publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), () => now)
  const track = { title: '晴天', artist: '周杰伦' }
  const writes = []
  const sync = createPublisher(state => publish(privateKey, state, async (_, { body, headers }) => {
    writes.push(body)
    const value = body.length === 1 ? body : JSON.parse(body)
    assert.equal(server.publish(headers.Authorization, value), true)
    return new Response(null, { status: 204 })
  }, now), () => now)
  await sync(false, { ...track, album: 'private', elapsedTime: 18 })
  assert.deepEqual(writes, [JSON.stringify({ working: false, track })])
  assert.deepEqual(server.read(), { working: false, track })
  now += 100
  await sync(true, track)
  now += 4999
  await sync(true, track)
  assert.equal(writes.length, 2)
  now++
  await sync(true, track)
  assert.equal(writes.length, 3)
  now += 15_000
  assert.equal(server.read().track, undefined)
  assert.equal(server.read().working, true)
  await sync(true, { ...track, title: '七里香' })
  assert.equal(server.read().track.title, '七里香')
  now++
  await sync(true)
  assert.equal(writes.at(-1), '1')
  assert.equal(server.read().track, undefined)
  assert.equal(server.read().working, true)
})
