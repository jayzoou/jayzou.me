import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { deskCatPath } from '../../shared/deskCat.js'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { staticKnowledgeStore } from '../src/knowledge.js'

const origin = 'https://www.jayzou.me'
const headers = { Origin: origin, 'Content-Type': 'application/json' }
const id = 'a'.repeat(32)
function makeApp(env: NodeJS.ProcessEnv = {}) {
  return createApp({
    knowledge: staticKnowledgeStore({ version: 'test', articles: [] }),
    profile: { name: 'test', intro: '', experience: [], education: [], projects: [], skills: [], links: [] },
  }, readConfig({ NODE_ENV: 'production', AI_ENABLED: 'false', AI_USAGE_DB: ':memory:',
    ALLOWED_ORIGINS: origin, AI_API_IP_RPM: '1', ...env }), undefined, async () => [])
}
function send(app: ReturnType<typeof makeApp>, action: string, visitorId = id) {
  return app.request(deskCatPath, { method: 'POST', headers, body: JSON.stringify({ action, visitorId }) })
}

test('desk cat counts each browser once per action across API restarts and workers', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'jay-cat-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const api = () => makeApp({ AI_USAGE_DB: join(dir, 'usage.sqlite') })
  const app = api()
  const first = await send(app, 'pet')
  assert.equal(first.status, 200)
  assert.equal(first.headers.has('set-cookie'), false)
  assert.match(first.headers.get('cache-control') ?? '', /no-store/)
  assert.equal(first.headers.get('access-control-allow-origin'), origin)
  assert.deepEqual(await first.json(), { action: 'pet', count: 1, firstTime: true })
  const other = api()
  assert.deepEqual(await (await send(other, 'pet')).json(), { action: 'pet', count: 1, firstTime: false })
  assert.deepEqual(await (await send(other, 'feed')).json(), { action: 'feed', count: 1, firstTime: true })
  const pending = await Promise.all([app, other].map(async worker => (await send(worker, 'feed', 'b'.repeat(32))).json()))
  assert.deepEqual(new Set(pending), new Set([{ action: 'feed', count: 2, firstTime: true }, { action: 'feed', count: 2, firstTime: false }]))
  assert.deepEqual(await (await send(api(), 'feed')).json(), { action: 'feed', count: 2, firstTime: false })
  for (const file of await readdir(dir)) assert.equal((await readFile(join(dir, file))).includes(id), false)
})

test('rejects missing or untrusted origins, oversized requests and forged inputs before counting', async () => {
  const app = makeApp()
  const body = JSON.stringify({ action: 'pet', visitorId: id })
  const request = (payload: string, fields: Record<string, string>) =>
    app.request(deskCatPath, { method: 'POST', headers: fields, body: payload })
  assert.equal((await request(body, { 'Content-Type': 'application/json' })).status, 403)
  assert.equal((await request(body, { ...headers, Origin: 'https://example.com' })).status, 403)
  assert.equal((await request(body, { Origin: origin })).status, 415)
  assert.equal((await request(body + ' '.repeat(256), headers)).status, 413)
  assert.equal((await request(JSON.stringify({ action: 'pet', visitorId: id, count: 8 }), headers)).status, 400)
  assert.equal((await send(app, 'feed', 'wrong')).status, 400)
  assert.equal((await send(app, 'play')).status, 400)
  assert.deepEqual(await (await send(app, 'pet')).json(), { action: 'pet', count: 1, firstTime: true })
})

test('rate limiting rolls back the new visitor and still allows repeat play', async () => {
  const app = makeApp()
  for (let i = 0; i < 10; i++) assert.equal((await send(app, 'pet', String(i).repeat(32))).status, 200)
  const blocked = await send(app, 'pet')
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('retry-after')) > 0)
  assert.deepEqual(await (await send(app, 'pet', '0'.repeat(32))).json(), { action: 'pet', count: 10, firstTime: false })
})

test('an unavailable counter never returns a made-up count or disables activity', async () => {
  const app = makeApp({ DESK_CAT_DB: tmpdir() })
  const response = await send(app, 'pet')
  assert.equal(response.status, 503)
  assert.doesNotMatch(await response.text(), /"count"/)
  assert.equal((await app.request('/api/activity')).status, 200)
})
