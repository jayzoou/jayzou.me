import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import test from 'node:test'
import { createPublisher, publish } from './codex-publisher.mjs'
import { createPublicPresence } from '../server/src/publicPresence.ts'

test('a resting cat sends a bounded pose only and goes neutral on expiry', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  let now = Date.now()
  const server = createPublicPresence(publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), () => now)
  const writes = []
  const sync = createPublisher(state => publish(privateKey, state, async (_, { body, headers }) => {
    writes.push(body)
    assert.equal(server.publish(headers.Authorization, body.length === 1 ? body : JSON.parse(body)), true)
    return new Response(null, { status: 204 })
  }, now), () => now)
  const rest = pose => sync(false, undefined, false, false, pose)
  await rest({ pose: 'nap', minutes: 60 })
  assert.deepEqual(writes, [])
  for (const pose of ['stretch', 'yarn', 'nap']) {
    await rest(pose)
    assert.equal(writes.at(-1), JSON.stringify({ working: false, pose }))
    assert.equal(server.read().pose, pose)
    now += 5000
  }
  await rest('nap')
  assert.equal(writes.length, 4)
  now += 15_000
  assert.equal(server.read().pose, undefined)
  assert.equal(server.read().working, false)
  const sent = now
  now += 16_000
  await publish(privateKey, { working: false, pose: 'nap' }, async (_, { body, headers }) => {
    assert.equal(server.publish(headers.Authorization, JSON.parse(body)), false)
    return new Response(null, { status: 204 })
  }, sent)
  assert.equal(server.read().pose, undefined)
  await sync(true, undefined, false, false, 'nap')
  assert.equal(writes.at(-1), '1')
  assert.equal(server.read().pose, undefined)
})

test('a signed test flag renews, clears and expires without disclosing a command', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  let now = Date.now()
  const server = createPublicPresence(publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), () => now)
  const writes = []
  const sync = createPublisher(state => publish(privateKey, state, async (_, { body, headers }) => {
    writes.push(body)
    assert.equal(server.publish(headers.Authorization, body.length === 1 ? body : JSON.parse(body)), true)
    return new Response(null, { status: 204 })
  }, now), () => now)
  await sync(false, undefined, false, true)
  assert.deepEqual(writes, ['{"working":false,"task":"testing"}'])
  now += 5000
  await sync(false, undefined, false, true)
  assert.equal(writes.length, 2)
  now++
  await sync(false)
  assert.equal(writes.at(-1), '0')
  assert.equal(server.read().task, undefined)
  now++
  await sync(true, undefined, true, true)
  assert.equal(server.read().task, 'testing')
  now += 15_000
  assert.equal(server.read().task, undefined)
  assert.equal(server.read().working, true)
})

test('writing publishes just a flag and expires independently of coding, with or without music', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  let now = Date.now()
  const server = createPublicPresence(publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), () => now)
  const track = { title: '夜曲', artist: '乐手' }
  const writes = []
  const sync = createPublisher(state => publish(privateKey, state, async (_, { body, headers }) => {
    writes.push(body)
    assert.equal(server.publish(headers.Authorization, body.length === 1 ? body : JSON.parse(body)), true)
    return new Response(null, { status: 204 })
  }, now), () => now)
  await sync(false, undefined, true)
  assert.equal(writes[0], '{"working":false,"writing":true}')
  assert.equal(server.read().writing, true)
  now += 5000
  await sync(false, undefined, true)
  assert.equal(writes.length, 2)
  now++
  await sync(true, track, true)
  assert.deepEqual(server.read(), { working: true, writing: true, track })
  now += 15_000
  assert.equal(server.read().writing, undefined)
  assert.equal(server.read().working, true)
  await sync(true, track, true)
  now++
  await sync(true, track, false)
  assert.deepEqual(server.read(), { working: true, track })
})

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
