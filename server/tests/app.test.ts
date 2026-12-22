import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '@hono/node-server'
import { DefaultChatTransport, readUIMessageStream, type UIMessageChunk } from 'ai'
import { createApp as runtimeApp } from '../src/app.js'
import { createFixtureService, type MockContext } from './fixture.js'
import { readConfig } from '../src/config.js'
import { insightSchema, type Knowledge, type PortfolioMessage, type Profile } from '../../shared/ai/contracts.js'
import { eventResponse } from '../src/stream.js'
import { loadKnowledgeIndex, loadProfile, staticKnowledgeStore } from '../src/knowledge.js'
import { eventLoopPath } from '../../shared/ai/eventLoopLesson.js'

const profile: Profile = { name: 'Test author', intro: '仅测试数据', skills: [], experience: [], education: [], projects: [], links: [] }
const knowledge: Knowledge = {
  version: 'fixture-v1', articles: [{ path: '/posts/test/example/', title: '闭包', description: '作用域笔记', category: '测试', sections: [
    { heading: '介绍', anchor: 'heading-0', text: '保管柜保存私有状态。' },
    { heading: '例子', anchor: 'heading-1', text: '函数返回另一个函数。' },
    { heading: '应用', anchor: 'heading-2', text: '计数器可以通过闭包封装变量。' },
  ] }],
}
const config = readConfig({ BAILIAN_API_KEY: 'test-key' })
const createApp = (context: MockContext, options: typeof config) => runtimeApp(context, { ...options, AI_USAGE_DB: ':memory:', AI_IP_RPM: 100 }, createFixtureService(context))
const app = createApp({ profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }, config)
const json = (data: unknown, headers: Record<string, string> = {}): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data) })
const messages = (query: string): PortfolioMessage[] => [{ id: 'u1', role: 'user', parts: [{ type: 'text', text: query }] }]

test('weather is public, independent of presence and optional for offline installations', async () => {
  const reading = { sky: 'rain', at: Date.now(), daylight: true, celsius: 19, stale: false } as const
  const site = runtimeApp({ profile, knowledge: staticKnowledgeStore(knowledge) }, { ...config, AI_USAGE_DB: ':memory:' },
    undefined, async () => [], { weather: async () => reading })
  const response = await site.request('/api/desk-weather?city=other')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('set-cookie'), null)
  assert.deepEqual(await response.json(), reading)
  assert.equal((await app.request('/api/desk-weather')).status, 204)
})

async function reply(query: string, api = '/api/chat', body: Record<string, unknown> = {}, targetApp = app) {
  const transport = new DefaultChatTransport<PortfolioMessage>({
    api: `http://local${api}`, body,
    fetch: async (input, init) => {
      const response = await targetApp.request(input, init)
      if (!response.body) return response
      // Split at every byte, including inside UTF-8 and SSE framing.
      return new Response(response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) { for (let i = 0; i < chunk.length; i++) controller.enqueue(chunk.subarray(i, i + 1)) },
      })), { headers: response.headers, status: response.status })
    },
  })
  const stream = await transport.sendMessages({ trigger: 'submit-message', chatId: 'test', messageId: undefined, messages: messages(query), abortSignal: undefined })
  let result: PortfolioMessage | null = null
  for await (const message of readUIMessageStream<PortfolioMessage>({ stream, terminateOnError: true })) result = message
  assert.ok(result)
  return result
}

test('Codex status is one uncached bit for the local development API only', async t => {
  const home = await mkdtemp(join(tmpdir(), 'jay-presence-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const folder = join(home, 'jayzou-presence')
  await mkdir(join(folder, 'active'), { recursive: true })
  await writeFile(join(folder, 'enabled'), '')
  await writeFile(join(folder, 'active', 'a'.repeat(64) + '-' + 'b'.repeat(64)), '')
  const context = { profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }
  const check = (env: NodeJS.ProcessEnv, origin = 'http://localhost:5000') => {
    const cfg = readConfig({ CODEX_HOME: home, AI_USAGE_DB: ':memory:', AI_ENABLED: 'false',
      ALLOWED_ORIGINS: 'http://localhost:5000,https://jayzou.me', ...env })
    return runtimeApp(context, cfg, createFixtureService(context), async () => [])
      .request('/api/activity', { headers: { Origin: origin } })
  }
  const result = await check({ NODE_ENV: 'development' })
  assert.equal(result.headers.get('x-codex-working'), '1')
  assert.equal(result.headers.get('cache-control'), 'private, no-store')
  assert.equal(result.headers.has('set-cookie'), false)
  assert.deepEqual(await result.json(), [])
  for (const response of [await check({}), await check({ NODE_ENV: 'production' }),
    await check({ NODE_ENV: 'development', HOST: '0.0.0.0' }),
    await check({ NODE_ENV: 'development' }, 'https://jayzou.me')]) {
    assert.equal(response.headers.has('x-codex-working'), false)
  }
})

test('daily music uses local samples only and can be disabled without disabling the live song', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-21T12:00:00+08:00') })
  for (const enabled of ['true', 'false']) {
    let title = ''
    const cfg = readConfig({ NODE_ENV: 'development', CODEX_HOME: '/nonexistent', AI_USAGE_DB: ':memory:',
      AI_ENABLED: 'false', DESK_DAILY_MOOD: enabled })
    const dev = runtimeApp({ profile, knowledge: staticKnowledgeStore(knowledge) }, cfg, undefined, async () => [], {
      music: async () => title ? { title, artist: '甲' } : undefined,
    })
    for (let i = 1; i <= 5; i++) {
      title = '歌' + i
      for (let j = 0; j < 3; j++) {
        assert.ok((await dev.request('/api/activity')).headers.has('x-netease-track'))
        t.mock.timers.tick(10_000)
      }
    }
    title = ''
    const later = await dev.request('/api/activity')
    assert.equal(later.headers.has('x-netease-track'), false)
    assert.equal(later.headers.get('x-cat-daily-mood'), enabled === 'true' ? 'music5' : null)
    const remote = await dev.request('/api/activity', { headers: { 'x-activity-public': '1' } })
    assert.equal(remote.headers.has('x-cat-daily-mood'), false)
  }
})

test('a long writing session exposes only a temporary stretch header and music alone cannot sustain it', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-21T12:00:00+08:00') })
  let writing = true
  const context = { profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }
  const cfg = readConfig({ NODE_ENV: 'development', CODEX_HOME: '/nonexistent', AI_USAGE_DB: ':memory:', AI_ENABLED: 'false' })
  const dev = runtimeApp(context, cfg, createFixtureService(context), async () => [], {
    writing: () => writing, music: async () => ({ title: '蓝色', artist: '乐队' }),
  })
  let elapsed = 0
  let response = await dev.request('/api/activity')
  while (!response.headers.has('x-cat-stretch') && elapsed < 50 * 60) {
    t.mock.timers.tick(15_000)
    elapsed += 15
    response = await dev.request('/api/activity')
  }
  assert.ok(elapsed >= 40 * 60)
  assert.equal(response.headers.get('x-cat-stretch'), '1')
  assert.deepEqual(await response.json(), [])
  const remote = await dev.request('/api/activity', { headers: { 'x-activity-public': '1' } })
  assert.equal(remote.headers.has('x-cat-stretch'), false)
  writing = false
  const music = await dev.request('/api/activity')
  assert.ok(music.headers.has('x-netease-track'))
  assert.equal(music.headers.has('x-cat-stretch'), false)
})

test('only local development readers can request music, writing and testing, independently of Codex hooks', async () => {
  const context = { profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }
  let samples = 0
  const track = { title: '蓝色', artist: '乐队' }
  const cfg = readConfig({ NODE_ENV: 'development', CODEX_HOME: '/nonexistent', AI_USAGE_DB: ':memory:',
    AI_ENABLED: 'false', ALLOWED_ORIGINS: 'http://localhost:5000,https://jayzou.me' })
  const dev = runtimeApp(context, cfg, createFixtureService(context), async () => [], {
    music: async () => { samples++; return track }, writing: () => { samples++; return true },
    testing: async () => { samples++; return true },
  })
  for (const response of [
    await dev.request('/api/activity', { headers: { Origin: 'https://jayzou.me' } }),
    await dev.request('/api/activity', { headers: { 'x-activity-public': '1' } }),
    await dev.request('http://example.com/api/activity'),
  ]) {
    assert.equal(response.headers.has('x-netease-track'), false)
    assert.equal(response.headers.has('x-blog-writing'), false)
    assert.equal(response.headers.has('x-desk-task'), false)
  }
  assert.equal(samples, 0)
  const local = await dev.request('/api/activity', { headers: { Origin: 'http://localhost:5000' } })
  assert.deepEqual(JSON.parse(decodeURIComponent(local.headers.get('x-netease-track') ?? '')), track)
  assert.equal(local.headers.get('x-codex-working'), '0')
  assert.equal(local.headers.get('x-blog-writing'), '1')
  assert.equal(local.headers.get('x-desk-task'), 'testing')
  assert.equal(samples, 3)
  assert.equal(local.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual(await local.json(), [])
})

test('cat poses stay on loopback, carry no idle time and yield to a live task', async () => {
  const context = { profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }
  const cfg = readConfig({ NODE_ENV: 'development', CODEX_HOME: '/nonexistent', AI_USAGE_DB: ':memory:', AI_ENABLED: 'false' })
  let calls = 0
  let testing = false
  const api = runtimeApp(context, cfg, createFixtureService(context), async () => [], {
    rest: async busy => { calls++; return busy ? undefined : 'nap' },
    testing: async () => testing,
  })
  const remote = await api.request('/api/activity', { headers: { 'x-activity-public': '1' } })
  assert.equal(remote.headers.has('x-cat-pose'), false)
  assert.equal(calls, 0)
  const local = await api.request('/api/activity')
  assert.equal(local.headers.get('x-cat-pose'), 'nap')
  assert.equal(local.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual(await local.json(), [])
  testing = true
  const active = await api.request('/api/activity')
  assert.equal(active.headers.has('x-cat-pose'), false)
  assert.equal(active.headers.get('x-desk-task'), 'testing')
})

test('one live subscription follows local activity and keeps shared and production streams public', { timeout: 8000 }, async t => {
  const home = await mkdtemp(join(tmpdir(), 'jay-stream-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const folder = join(home, 'jayzou-presence')
  const marker = join(folder, 'active', 'a'.repeat(64) + '-' + 'b'.repeat(64))
  await mkdir(join(folder, 'active'), { recursive: true })
  await writeFile(join(folder, 'enabled'), '')
  const context = { profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }
  const server = (mode: string) => runtimeApp(context, readConfig({
    CODEX_HOME: home, NODE_ENV: mode, AI_ENABLED: 'false', AI_USAGE_DB: ':memory:',
    ALLOWED_ORIGINS: 'http://localhost:5000,https://jayzou.me',
  }), createFixtureService(context), async () => [])
  const dev = server('development')
  const connection = new AbortController()
  const deadline = setTimeout(() => connection.abort(), 7000)
  t.after(() => clearTimeout(deadline))
  async function subscribe(target: typeof dev, headers: Record<string, string>) {
    const response = await target.request('/api/activity', {
      signal: connection.signal, headers: { Accept: 'text/event-stream', ...headers },
    })
    assert.match(response.headers.get('content-type') ?? '', /^text\/event-stream/)
    assert.match(response.headers.get('cache-control') ?? '', /no-store/)
    assert.equal(response.headers.has('set-cookie'), false)
    assert.equal(response.headers.has('x-codex-working'), false)
    assert.ok(response.body)
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    t.after(() => reader.cancel())
    return async () => {
      const result = await reader.read()
      return result.value ?? 'closed'
    }
  }
  const read = await subscribe(dev, { Origin: 'http://localhost:5000' })
  assert.match(await read(), /^:/)
  assert.equal(await read(), 'data: {"projects":[]}\n\n')
  assert.equal(await read(), 'data: {"working":false}\n\n')
  await writeFile(marker, '')
  assert.equal(await read(), 'data: {"working":true}\n\n')
  const publicEvents = []
  for (const next of [await subscribe(dev, { Origin: 'https://jayzou.me' }),
    await subscribe(dev, { 'x-activity-public': '1' }), await subscribe(server('production'), {})]) {
    const first = await next()
    assert.equal(first.startsWith(':') ? await next() : first, 'data: {"projects":[]}\n\n')
    publicEvents.push(next())
  }
  await rm(marker)
  assert.equal(await Promise.race([read(), ...publicEvents]), 'data: {"working":false}\n\n')
  connection.abort()
  assert.deepEqual(await Promise.all([...publicEvents, read()]), ['closed', 'closed', 'closed', 'closed'])
})

test('health and origin policy are explicit', async () => {
  const response = await app.request('/health', { headers: { Origin: 'http://localhost:5000' } })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5000')
  assert.ok(response.headers.get('x-request-id'))
  assert.equal((await response.json()).articleCount, 1)
  assert.equal((await app.request('/health', { headers: { Origin: 'https://untrusted.example' } })).status, 403)
})
test('article exercise help accepts a known question and checks its published source', async () => {
  const api = '/api/articles/event-loop/help'
  const request = { exercise: 'order', action: 'hint', messages: messages('我以为 C 在 B 前') }
  assert.equal((await app.request(api, json(request))).status, 404)
  assert.equal((await app.request(api, json({ ...request, exercise: 'unknown' }))).status, 400)
  assert.equal((await app.request(api, json({ ...request, action: 'unknown' }))).status, 400)
  assert.equal((await app.request(api, json({ ...request, messages: messages('答'.repeat(601)) }))).status, 400)
  const source = {
    path: eventLoopPath, title: '事件循环', category: 'JS 核心', description: '浏览器事件循环',
    sections: [{ heading: '预测输出', anchor: 'heading-8', text: '同步脚本结束后，再处理微任务。' }],
  }
  const lesson = createApp({ profile, knowledge: staticKnowledgeStore({ ...knowledge, articles: [source] }), delayMs: 0 }, config)
  const result = await reply('我以为 C 在 B 前', api, { exercise: 'order', action: 'hint' }, lesson)
  const hint = result.parts.find(part => part.type === 'data-eventLoopHelp')
  assert.equal(hint?.type, 'data-eventLoopHelp')
  assert.ok(!Object.hasOwn(hint.data ?? {}, 'simulated'))
  assert.match(hint.data.text, /立即执行/)
})
test('configuration rejects missing credentials and invalid ports', () => {
  assert.throws(() => readConfig({}))
  assert.equal(readConfig({ BAILIAN_API_KEY: 'test-key' }).BAILIAN_MODEL, 'qwen-plus')
  assert.throws(() => readConfig({ BAILIAN_API_KEY: '' }))
  assert.throws(() => readConfig({ BAILIAN_API_KEY: ' ' }))
  assert.throws(() => readConfig({ BAILIAN_API_KEY: 'fixture', BAILIAN_BASE_URL: 'file:///tmp/model' }))
  assert.throws(() => readConfig({ BAILIAN_API_KEY: 'fixture', PORT: '0' }))
  assert.throws(() => readConfig({ BAILIAN_API_KEY: 'fixture', ALLOWED_ORIGINS: 'not-a-url' }))
  assert.throws(() => readConfig({ BAILIAN_API_KEY: 'fixture', NODE_ENV: 'unsupported' }))
})
test('a missing knowledge snapshot is only allowed when optional', async () => {
  const filename = new URL('./fixtures/missing-knowledge.json', import.meta.url).pathname
  assert.deepEqual(await loadKnowledgeIndex(filename), { version: 'unconfigured', shards: [] })
  await assert.rejects(loadKnowledgeIndex(filename, true), /Required knowledge snapshot is missing/)
})
test('development accepts changing loopback ports for POST and CORS preflight', async () => {
  for (const origin of ['http://localhost:5002', 'http://127.0.0.1:5012', 'http://[::1]:5003']) {
    const response = await app.request('/api/chat', json({ messages: messages('你好') }, { Origin: origin }))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('access-control-allow-origin'), origin)
    assert.match(response.headers.get('content-type') || '', /text\/event-stream/)
    assert.match(await response.text(), /data: \[DONE\]/)
    const preflight = await app.request('/api/chat', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } })
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
  }
})
test('development rejects lookalike domains, opaque origins and URLs with credentials or paths', async () => {
  for (const origin of ['http://localhost.evil.example:5002', 'http://127.0.0.1.evil.example', 'null', 'http://user@localhost:5002', 'http://localhost:5002/path', 'http://localhost:5002?query=1']) {
    const response = await app.request('/api/chat', json({ messages: messages('你好') }, { Origin: origin }))
    assert.equal(response.status, 403, origin)
  }
})
test('production and test only accept the configured origin allowlist', async () => {
  for (const mode of ['production', 'test']) {
    const restricted = createApp({ profile, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }, readConfig({ BAILIAN_API_KEY: 'fixture', NODE_ENV: mode, ALLOWED_ORIGINS: 'https://jayzou.me' }))
    for (const origin of ['http://localhost:5002', 'http://127.0.0.1:5002', 'http://[::1]:5002', 'https://untrusted.example']) {
      assert.equal((await restricted.request('/health', { headers: { Origin: origin } })).status, 403)
    }
    const response = await restricted.request('/health', { headers: { Origin: 'https://jayzou.me' } })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://jayzou.me')
  }
})
test('invalid JSON, media types, requests and oversized bodies fail before streaming', async () => {
  assert.equal((await app.request('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400)
  assert.equal((await app.request('/api/chat', { method: 'POST', body: '{}' })).status, 415)
  assert.equal((await app.request('/api/chat', json({ messages: [] }))).status, 400)
  assert.equal((await app.request('/api/chat', json({ messages: messages(' ') }))).status, 400)
  assert.equal((await app.request('/api/chat', json({ messages: messages('hello'), contractVersion: '2' }))).status, 400)
  assert.equal((await app.request('/api/chat', json({ ignored: 'x'.repeat(130 * 1024) }))).status, 413)
})
test('body-only search hits preserve real source anchors', async () => {
  const response = await app.request('/api/articles?q=' + encodeURIComponent('保管柜'))
  const result = await response.json()
  assert.equal(result.articles[0].path, '/posts/test/example/')
  assert.equal(result.articles[0].anchor, 'heading-0')
  assert.match(result.articles[0].excerpt, /保管柜/)
})
test('AI SDK consumes fragmented Chinese text and tool lifecycle', async () => {
  const message = await reply('有哪些关于闭包的文章？')
  assert.ok(message.parts.some(part => part.type === 'text' && part.text.includes('推荐《闭包》') && part.text.includes('作用域笔记')))
  const part = message.parts.find(part => part.type === 'tool-recommendArticles')
  assert.ok(part?.type === 'tool-recommendArticles' && part.state === 'output-available')
  assert.equal(part.output.articles[0]?.anchor, 'heading-2')
  assert.match(part.output.articles[0]?.excerpt || '', /闭包封装变量/)
  assert.ok(message.parts.some(part => part.type === 'source-url'))
})
test('article lookup rejects generic words and handles missing articles', async () => {
  const empty = await app.request('/api/articles?q=' + encodeURIComponent('有没有关于 Kotlin 协程的文章？'))
  assert.deepEqual((await empty.json()).articles, [])
  const answer = await reply('有没有防抖相关的文章？')
  assert.ok(answer.parts.some(part => part.type === 'text' && part.text.includes('没有找到')))
})

test('ordinal follow-ups select a catalog anchor in the original result order', async () => {
  const result = await reply('第二篇讲了什么？', '/api/chat', { previousSources: [
    { path: '/posts/unknown/', anchor: 'missing' },
    { path: '/posts/test/example/', anchor: 'heading-1' },
  ] })
  const tool = result.parts.find(part => part.type === 'tool-recommendArticles')
  assert.ok(tool?.type === 'tool-recommendArticles' && tool.state === 'output-available')
  assert.equal(tool.output.articles[0]?.anchor, 'heading-1')
  assert.equal(tool.output.articles[0]?.heading, '例子')
  const missing = await reply('第二篇讲了什么？')
  assert.ok(missing.parts.some(part => part.type === 'text' && part.text.includes('找不到你指的那篇')))
})
test('missing resume fields stay empty', async () => {
  const resume = (await reply('你的技能栈是什么')).parts.find(part => part.type === 'tool-showResumeSection')
  assert.ok(resume?.type === 'tool-showResumeSection' && resume.state === 'output-available')
  assert.deepEqual(resume.output.profile.skills, [])
})
test('configured fictional resume answers section questions through the chat stream', async () => {
  const fixture = await loadProfile(new URL('./fixtures/fictional-profile.json', import.meta.url).pathname)
  const resumeApp = createApp({ profile: fixture, knowledge: staticKnowledgeStore(knowledge), delayMs: 0 }, config)
  const cases = [
    ['查看简历', 'overview', '十年前端开发经验'],
    ['有多少年工作经验，管理过多少人？', 'experience', '管理 6 人前端团队'],
    ['上一份工作是否有直属下属？', 'experience', '本人没有直属下属'],
    ['毕业于哪所大学？', 'education', '南京信息工程大学'],
    ['你的技术栈是什么？', 'skills', 'TanStack Query'],
    ['是否有 Kubernetes 运维经验？', 'skills', '没有独立负责大型后端系统或 Kubernetes 集群运维'],
    ['商城首屏优化效果和测试条件是什么？', 'projects', '模拟 4G 网络'],
    ['Vue 3 迁移全部完成了吗？', 'projects', '整体迁移尚未完成'],
    ['GitHub 地址是什么？', 'overview', '简历未提供 GitHub 地址'],
    ['邮箱是什么？', 'overview', 'zhangchen@example.com'],
  ] as const
  for (const [question, section, expected] of cases) {
    const result = await reply(question, '/api/chat', {}, resumeApp)
    const text = result.parts.filter(part => part.type === 'text').map(part => part.text).join('')
    assert.ok(text.includes(expected), question)
    assert.match(text, /虚构测试简历/)
    const tool = result.parts.find(part => part.type === 'tool-showResumeSection')
    assert.ok(tool?.type === 'tool-showResumeSection' && tool.state === 'output-available')
    assert.equal(tool.output.section, section)
    assert.deepEqual(tool.output.profile, fixture)
    assert.ok(!Object.hasOwn(tool.output ?? {}, 'simulated'))
  }
})
test('resume keywords preserve explicit article intents', async () => {
  const result = await reply('推荐关于闭包性能优化的文章')
  assert.ok(result.parts.some(part => part.type === 'tool-recommendArticles'))
  assert.ok(!result.parts.some(part => part.type === 'tool-showResumeSection'))
})
test('insights use the requested published body, version and validated final object', async () => {
  const message = await reply('生成导读', '/api/articles/insights', { articlePath: '/posts/test/example' })
  const part = message.parts.find(part => part.type === 'data-insight')
  assert.ok(part?.type === 'data-insight')
  const result = insightSchema.parse(part.data)
  assert.equal(result.points.length, 3)
  assert.equal(result.contentVersion, 'fixture-v1')
  assert.equal(result.sources[1]?.anchor, 'heading-1')
  assert.equal((await app.request('/api/articles/insights', json({ articlePath: '/posts/missing' }))).status, 404)
})
test('removed contact endpoint returns 404', async () => {
  assert.equal((await app.request('/api/contact', json({}))).status, 404)
})
test('structured mindmaps reject cycles and missing parents', () => {
  const base = { articlePath: '/posts/test/example/', contentVersion: 'v1', points: ['a', 'b', 'c'], sources: [] }
  assert.equal(insightSchema.safeParse({ ...base, nodes: [{ id: 'n0', label: 'root', parentId: null }, { id: 'n1', label: 'cycle', parentId: 'n2' }, { id: 'n2', label: 'cycle', parentId: 'n1' }] }).success, false)
  assert.equal(insightSchema.safeParse({ ...base, nodes: [{ id: 'n0', label: 'root', parentId: null }, { id: 'n1', label: 'missing', parentId: 'n9' }] }).success, false)
})
test('canceling the response closes the event producer', async () => {
  let resolveClosed: () => void = () => {}
  const closed = new Promise<void>(resolve => { resolveClosed = resolve })
  async function* producer(): AsyncGenerator<UIMessageChunk> {
    try { while (true) yield { type: 'text-delta', id: 't', delta: '测试' } }
    finally { resolveClosed() }
  }
  const response = eventResponse(producer(), new AbortController().signal)
  const reader = response.body!.getReader()
  await reader.read()
  await reader.cancel()
  await closed
})
test('Node adapter serves a real HTTP SSE response', async () => {
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 })
  try {
    if (!server.listening) await once(server, 'listening')
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const response = await fetch(`http://127.0.0.1:${address.port}/api/chat`, json({ messages: messages('闭包') }))
    assert.match(response.headers.get('content-type') || '', /text\/event-stream/)
    assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), 'v1')
    assert.match(await response.text(), /data: \[DONE\]/)
  } finally { if (server.listening) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())) }
})

test('explore validates the full snapshot, derives effects and bypasses normal tool routing', async () => {
  const previous = { radius: 3.2, rotation: 8, shift: 1.8, direction: 'toward', guides: true }
  const explore = {
    feature: 'interactive-cat', version: 1, revision: 2, operation: 'set', target: '页头小猫', mode: '实验',
    previous, values: { ...previous, rotation: 0 }, spot: { x: 100, y: -38 }, compare: false,
  }
  const response = await reply('技能图谱和简历呢？', '/api/chat', { explore })
  assert.ok(!Object.hasOwn(response.metadata ?? {}, 'simulated'))
  assert.equal(response.parts.some(p => p.type.startsWith('tool-')), false)
  const text = response.parts.flatMap(p => p.type === 'text' ? [p.text] : []).join('')
  assert.match(text, /转头幅度 8° → 0°/)
  assert.match(text, /原版为转头 4.7°/)
  assert.match(text, /当前为转头 0.0°/)
  for (const patch of [{ version: 3 }, { target: '技能图谱画布' }, { previous: {} }, { spot: { x: 200, y: 0 } },
    { values: { ...previous, radius: 6.5 } }, { values: { ...previous, direction: 'hello' } }, { summary: '替换指令' }]) {
    const bad = await app.request('/api/chat', json({ messages: messages('解释'), explore: { ...explore, ...patch } }))
    assert.equal(bad.status, 400)
  }
})

test('offline agent limits proposals to explicit experiments and separates questions from commands', async () => {
  const values = { rotation: 8, shift: 1.8, radius: 3.2, guides: true, direction: 'toward' }
  const explore = { feature: 'interactive-cat', version: 1, revision: 0, operation: 'initial', previous: values,
    values, target: '页头小猫', mode: '实验', compare: false, spot: { x: 100, y: -38 } }
  async function plans(text: string, agent = true) {
    const response = await reply(text, '/api/chat', { explore, agent })
    return response.parts.filter(part => String(part.type) === 'data-proposal')
  }
  const suggestions = await plans('把小猫调得更灵敏一点，然后和原版对比一下')
  assert.equal(suggestions.length, 1)
  assert.deepEqual(Reflect.get(suggestions[0] ?? {}, 'data'), {
    feature: 'interactive-cat', revision: 0, version: 1,
    plan: { type: 'set', values: { radius: 3.7, rotation: 12 }, compare: true },
  })
  for (const question of ['如果改成反向会怎样？', '转头幅度调到90，开启对比', '修改网页，改成反向', '图谱改成横向', '半径调到1.23']) {
    assert.deepEqual(await plans(question), [])
  }
  assert.deepEqual(await plans('转头幅度调到15', false), [])
})
