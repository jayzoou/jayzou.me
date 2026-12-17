import { siteTopic } from '../../shared/ai/siteTool.js'
import { agentContext, prepareAgent } from './agentTutor.js'
import { agentPath, agentHelpPath } from '../../shared/ai/agentLesson.js'
import { agentRevision } from '../../shared/ai/agentData.js'
import { sdkContext, prepareSdk } from './sdkTutor.js'
import { sdkPath, sdkHelpPath, sdkRevision } from '../../shared/ai/sdkLesson.js'
import { streamContext, prepareStream } from './streamTutor.js'
import { streamPath, streamHelpPath, streamRevision } from '../../shared/ai/streaming.js'
import { ragHelpPath, ragPath, revision } from '../../shared/ai/rag.js'
import { lessonContext, prepareLesson } from './ragTutor.js'
import { recallSchema } from '../../shared/ai/lessonHistory.js'
import { LessonMemory } from './lessonMemory.js'
import { guideRequest, guidePath, guidePlan, localRoute } from '../../shared/explore/guide.js'
import { exploreSchema } from '../../shared/explore/context.js'
import { explainFacts } from '../../shared/explore/facts.js'
import { randomUUID } from 'node:crypto'
import { getConnInfo } from '@hono/node-server/conninfo'
import { getCookie, setCookie } from 'hono/cookie'
import { isIP } from 'node:net'
import type { UIMessageChunk } from 'ai'
import type { ReportTrace } from '../../shared/ai/trace.js'
import { Budget, openLedger, Throttled, type Endpoint, type Turn } from './budget.js'
import { InsightCache } from './insightCache.js'
import { directAnswer } from './direct.js'
import { siteIntent } from './siteContext.js'
import { localChat, localReading, localHint, type FallbackReason } from './fallback.js'
import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { type Knowledge, contractVersion, grammarHelpPath, grammarHelpRequestSchema, sourceReferenceSchema } from '../../shared/ai/contracts.js'
import { grammarExercises } from '../../shared/ai/grammarTheaterHelp.js'
import { eventResponse } from './stream.js'
import { createLiveService, type AIContext, type AIService } from './llm.js'
import type { Config } from './config.js'
import { articleSource, resolveSources, searchArticles } from './knowledge.js'
import { isAllowedOrigin } from './origins.js'
import { retrieve } from './retrieval.js'
import { followUpSource, resolveReading, textOnly, type Reading } from './chatReference.js'
import { eventLoopActionSchema, eventLoopExercises, eventLoopExerciseSchema, eventLoopPath } from '../../shared/ai/eventLoopLesson.js'

const textPart = z.object({ type: z.literal('text'), text: z.string().max(8000) })
const chatRequest = z.object({
  contractVersion: z.literal(contractVersion).default(contractVersion),
  messages: z.array(z.object({ id: z.string().max(200), role: z.enum(['user', 'assistant']), parts: z.array(z.unknown()).max(30) })).min(1).max(40),
  previousTopic: siteTopic.optional(),
  reference: sourceReferenceSchema.optional(),
  previousSources: z.array(sourceReferenceSchema).max(5).optional(),
  previousList: z.array(sourceReferenceSchema).max(5).optional(),
})
const insightRequest = z.object({ articlePath: z.string().regex(/^\/posts\/[\w/-]+\/?$/) })
const eventLoopHelpRequest = chatRequest.extend({ exercise: eventLoopExerciseSchema, action: eventLoopActionSchema })

async function jsonBody(request: Request): Promise<unknown> {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new HTTPException(415, { message: '请使用 application/json。' })
  try { return await request.json() } catch { throw new HTTPException(400, { message: '请求不是有效 JSON。' }) }
}

type Env = { Variables: { requestId: string; identity?: ReturnType<Budget['identify']> } }
type Events = AsyncGenerator<UIMessageChunk>

type LocalResponse = (reason: FallbackReason) => Events

// These cards come from the same snapshot as the prompt, never from a model-supplied URL.
async function* withEvidence(events: Events, reading: Reading | undefined, plain: boolean): Events {
  if (!reading) return yield* events
  const references = reading.sources.map(({ path, anchor, version }) => ({ path, anchor, version }))
  for await (const part of events) {
    if (part.type !== 'start') { yield part; continue }
    yield { ...part, messageMetadata: { contractVersion, references, continued: reading.continued } }
    if (!plain) {
      const toolCallId = randomUUID()
      yield { type: 'tool-input-available', toolCallId, toolName: 'recommendArticles', input: { query: '' } }
      yield { type: 'tool-output-available', toolCallId, output: { articles: reading.sources } }
      for (const s of reading.sources) {
        const url = s.path + (s.anchor ? '#' + s.anchor : '')
        yield { type: 'source-url', sourceId: url, url, title: s.title }
      }
    }
  }
}

async function* guardedStream(turn: Turn, events: Events, fallback: LocalResponse): Events {
  let started = false
  let visible = false
  let failure: FallbackReason | undefined
  try {
    for await (const part of events) {
      if (turn.blocked) break
      if (part.type === 'start') started = true
      if (part.type === 'text-delta' || part.type === 'tool-output-available') visible = true
      if (part.type === 'error' && !visible) {
        failure = part.errorText.includes('超时') ? 'timeout' : 'provider'
        break
      }
      yield part
    }
    if (!turn.blocked && !failure) return
  } catch (error) {
    // Preserve a partial answer and its retry controls on unexpected interruptions.
    if (visible && !turn.blocked) throw error
    failure = 'provider'
  }
  const reason = turn.blocked ? 'quota' : failure ?? 'provider'
  for await (const part of fallback(reason)) {
    if (started && part.type === 'start') continue
    yield part
  }
}

function initBudget(config: Config) {
  try { return new Budget(openLedger(config.AI_USAGE_DB), config) }
  catch { console.warn('AI ledger unavailable. Local content only.') }
}

export function createApp(context: AIContext, config: Config, service?: AIService | ((turn: Turn) => AIService)) {
  const factory = service ?? createLiveService(context, config)
  const budget = initBudget(config)
  const insights = new InsightCache(config.AI_INSIGHTS_CACHE_SIZE)
  type Article = Knowledge['articles'][number]
  const tutors = {
    [ragHelpPath]: { path: ragPath, memory: new LessonMemory(revision, config.AI_HISTORY_CHARS),
      prepare: (article: Article, input: unknown, question: string) => prepareLesson(article, lessonContext.parse(input), question) },
    [streamHelpPath]: { path: streamPath, memory: new LessonMemory('streaming:' + streamRevision, config.AI_HISTORY_CHARS),
      prepare: (article: Article, input: unknown) => prepareStream(article, streamContext.parse(input)) },
    [agentHelpPath]: { path: agentPath, memory: new LessonMemory('agent:' + agentRevision, config.AI_HISTORY_CHARS),
      prepare: (article: Article, input: unknown) => prepareAgent(article, agentContext.parse(input)) },
    [sdkHelpPath]: { path: sdkPath, memory: new LessonMemory('sdk:' + sdkRevision, config.AI_HISTORY_CHARS),
      prepare: (article: Article, input: unknown) => prepareSdk(article, sdkContext.parse(input)) },
  }
  function acquire(c: Context<Env>, endpoint: Endpoint) {
    const identity = c.get('identity')
    const key = z.string().regex(/^[A-Za-z0-9_-]{8,128}$/).optional().parse(c.req.header('Idempotency-Key'))
    if (!config.AI_ENABLED || !identity || !budget) return
    try {
      const turn = budget.admit(identity, endpoint, key)
      if (turn) return { turn, live: typeof factory === 'function' ? factory(turn) : factory }
    } catch (error) {
      if (error instanceof Throttled) throw error
      console.warn('AI admission unavailable')
    }
  }
  function liveResponse(c: Context<Env>, endpoint: Endpoint,
    run: (live: AIService, signal: AbortSignal, report: ReportTrace) => Events, fallback: LocalResponse,
    reading?: Reading, plain = false) {
    const job = acquire(c, endpoint)
    return eventResponse((signal, report) => {
      const events = job
        ? guardedStream(job.turn, run(job.live, signal, report), fallback)
        : fallback(config.AI_ENABLED && c.get('identity') ? 'quota' : 'offline')
      // Send verified sources immediately. They survive a timeout without suppressing the fallback text.
      return withEvidence(events, reading, plain)
    }, c.req.raw.signal, () => job?.turn.release())
  }
  const app = new Hono<Env>()
  app.use('*', async (c, next) => {
    c.set('requestId', randomUUID())
    c.header('X-Request-Id', c.get('requestId'))
    const origin = c.req.header('Origin')
    if (origin && !isAllowedOrigin(origin, config)) return c.json({ error: { code: 'ORIGIN_DENIED', message: '来源未被允许。', requestId: c.get('requestId') } }, 403)
    await next()
  })
  app.use('*', cors({ credentials: true, origin: origin => isAllowedOrigin(origin, config) ? origin : undefined, allowMethods: ['GET', 'POST', 'OPTIONS'], allowHeaders: ['Content-Type', 'Idempotency-Key'], exposeHeaders: ['X-Request-Id', 'X-Portfolio-Contract', 'Retry-After'] }))
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store')
    if (budget) {
      const peer = c.env ? getConnInfo(c).remote.address : undefined
      const forwarded = c.req.header('X-Real-IP')
      const address = peer && peer === config.AI_TRUSTED_PROXY && forwarded && isIP(forwarded) ? forwarded : peer ?? 'local'
      try {
        const identity = budget.identify(address, getCookie(c, 'jay_ai'))
        if (identity.cookie) setCookie(c, 'jay_ai', identity.cookie, {
          path: '/api', maxAge: config.AI_SESSION_SECONDS, httpOnly: true,
          sameSite: 'Lax', secure: config.NODE_ENV === 'production',
        })
        c.set('identity', identity)
      } catch (error) {
        if (error instanceof Throttled) throw error
        console.warn('AI identity unavailable')
      }
    }
    await next()
  })
  app.use('/api/*', bodyLimit({ maxSize: config.AI_MAX_BODY_BYTES, onError: c => c.json({ error: { code: 'BODY_TOO_LARGE', message: '请求内容过大。', requestId: c.get('requestId') } }, 413) }))
  app.get('/health', c => c.json({ status: 'ok', provider: config.AI_ENABLED && budget ? 'bailian' : 'local', contractVersion, knowledgeVersion: context.knowledge.version, articleCount: context.knowledge.articleCount }))
  app.get('/api/articles', async c => {
    const query = z.string().max(200).parse(c.req.query('q') || '')
    const knowledge = await context.knowledge.snapshot()
    return c.json({ articles: query ? (config.AI_SECTION_SEARCH ? retrieve : searchArticles)(knowledge, query) : knowledge.articles.slice(0, 5).map(article => articleSource(article)) })
  })
  app.post(guidePath, async c => {
    c.header('Cache-Control', 'no-store')
    const { goal } = guideRequest.parse(await jsonBody(c.req.raw))
    const job = acquire(c, 'guide')
    if (!job) return c.json({ steps: localRoute(goal), source: 'fallback' })
    try {
      const result = await job.live.guide(goal, c.req.raw.signal)
      return c.json({ ...guidePlan.parse(result), source: 'model' })
    } catch {
      return c.json({ steps: localRoute(goal), source: 'fallback' })
    } finally { job.turn.release() }
  })
  app.post('/api/chat', async c => {
    const request = chatRequest.extend({ explore: exploreSchema.optional(), agent: z.boolean().optional(), trace: z.boolean().optional() }).parse(await jsonBody(c.req.raw))
    if (request.messages.at(-1)?.role !== 'user') throw new HTTPException(400, { message: '最后一条消息必须是用户文本。' })
    // Ignore assistant and tool content from old clients before it reaches any service.
    const turns = request.messages.flatMap(({ role, parts }) => {
      if (role !== 'user') return []
      const text = z.array(textPart).min(1).parse(parts).map(part => part.text).join('\n')
      return [{ role, content: z.string().trim().min(1).max(2000).parse(text) }]
    })
    const query = turns.at(-1)?.content
    if (!query) throw new HTTPException(400, { message: '请输入问题。' })
    if (request.explore) {
      const facts = explainFacts(request.explore)
      return liveResponse(c, 'chat', (live, signal) => live.chat(turns, signal, { exploration: facts, agent: request.agent }),
        reason => localChat(reason, [], facts.summary + ' ' + facts.hint))
    }
    const snapshot = await context.knowledge.snapshot()
    const prior = request.previousSources ?? []
    const enhanced = config.AI_SECTION_SEARCH
    const direct = directAnswer(query, snapshot, context.profile, request.previousTopic, undefined, [], enhanced)
    const site = siteIntent(query, request.previousTopic)
    const resolve = () => {
      if (direct || site) return {}
      if (enhanced) return resolveReading(snapshot, query, request)
      const selected = request.reference && resolveSources(snapshot, [request.reference])[0]
      const old = request.reference ? { source: selected, notice: selected ? undefined : '这条引用已失效，请重新选择原文章节。' }
        : followUpSource(snapshot, query, prior)
      return { legacy: old.source, notice: old.notice, choices: resolveSources(snapshot, prior).flatMap(s => s ? [s] : []) }
    }
    const resolution = resolve()
    const reading = 'reading' in resolution ? resolution.reading : undefined
    const focus = 'legacy' in resolution ? resolution.legacy : undefined
    const immediate = direct ?? (resolution.notice && directAnswer(query, snapshot, context.profile, undefined,
      resolution.notice, textOnly(query) ? [] : resolution.choices))
    if (immediate) return eventResponse(async function* (_signal, report) {
      if (request.trace) report({ stage: 'route', mode: 'direct' })
      yield* immediate(request.trace ? report : undefined)
    }, c.req.raw.signal)
    const history = reading && !reading.continued ? turns.slice(-1) : turns
    const plain = textOnly(query)
    return liveResponse(c, 'chat', (live, signal, report) => live.chat(history, signal, {
      focus, reading, previousTopic: request.previousTopic, report: request.trace ? report : undefined,
    }), reason => {
      if (reading) return localChat(reason, [], plain ? reading.sources.map(s => s.excerpt).join('\n\n')
        : '可以展开摘录或打开对应的原文章节。')
      const articles = site ? [] : focus ? [focus] : (enhanced ? retrieve : searchArticles)(snapshot, query)
      return plain ? localChat(reason, [], articles.map(s => s.excerpt).join('\n\n'))
        : localChat(reason, articles, undefined, site)
    }, reading, plain)
  })
  app.post('/api/articles/insights', async c => {
    const { articlePath } = insightRequest.parse(await jsonBody(c.req.raw))
    const article = await context.knowledge.article(articlePath)
    if (!article) throw new HTTPException(404, { message: '未找到已发布的文章，请先同步知识库。' })
    const version = context.knowledge.version
    const key = version + ':' + article.path
    const cached = insights.lookup(key, article)
    if (cached) return eventResponse(cached, c.req.raw.signal)
    const job = acquire(c, 'insights')
    if (!job) return eventResponse(localReading(article), c.req.raw.signal)
    const reservation = insights.reserve(key, article, version)
    return eventResponse(signal => {
      const events = guardedStream(job.turn, job.live.insights(article, signal), () => localReading(article))
      return reservation?.observe(events) ?? events
    }, c.req.raw.signal, () => {
      reservation?.cancel()
      job.turn.release()
    })
  })
  app.on('POST', Object.keys(tutors), async c => {
    const { path, memory: lessonMemory, prepare } = tutors[c.req.path as keyof typeof tutors]
    const { messages, lesson, id, recall } = chatRequest.extend({
      recall: recallSchema.optional(),
      lesson: z.unknown(), id: z.string().min(1).max(128).optional(),
    }).parse(await jsonBody(c.req.raw))
    const last = messages.at(-1)
    if (last?.role !== 'user') throw new HTTPException(400, { message: '请输入本轮问题。' })
    const question = z.string().trim().min(1).max(600).parse(z.array(textPart).parse(last.parts).map(p => p.text).join('\n'))
    const article = await context.knowledge.article(path)
    if (!article) throw new HTTPException(404, { message: '请先同步全景教程。' })
    const materials = await prepare(article, lesson, question)
    if (!materials) throw new HTTPException(400, { message: '无效的源码位置。' })
    const visitor = c.get('identity')?.visitor
    const thread = visitor && id ? lessonMemory.open(visitor, id, recall && budget
      ? { recall, query: question, sign: budget.signRagTurn.bind(budget) } : undefined) : undefined
    return liveResponse(c, 'chat', (live, signal) => {
      const events = live.chat([{ role: 'user', content: question }], signal,
        { reading: materials.reading, lessonHistory: thread?.history, lessonSummary: thread?.summary })
      return thread ? thread.observe(events, signal, { question, ...materials.position }) : events
    }, reason => localChat(reason, [], materials.hint))
  })
  app.post('/api/articles/event-loop/help', async c => {
    const { exercise, action, messages } = eventLoopHelpRequest.parse(await jsonBody(c.req.raw))
    const last = messages.at(-1)
    const attempt = z.string().trim().min(1).max(600).parse(last?.role === 'user' && last.parts.flatMap(part => {
      const parsed = textPart.safeParse(part)
      return parsed.success ? [parsed.data.text] : []
    }).join('\n'))
    const question = eventLoopExercises[exercise]
    const sections = (await context.knowledge.article(eventLoopPath))?.sections
    const section = sections?.find(item => item.anchor === question.anchor)
    if (!section) throw new HTTPException(404, { message: '未找到练习对应的文章章节，请先同步知识库。' })
    return liveResponse(c, 'event', (live, signal) => live.eventLoopHelp(question.focus, section, action, attempt, signal),
      () => localHint(question.hint))
  })
  app.post(grammarHelpPath, async c => {
    c.header('Cache-Control', 'no-store')
    const attempt = grammarHelpRequestSchema.parse(await jsonBody(c.req.raw))
    const exercise = grammarExercises[attempt.exercise]
    const article = await context.knowledge.article(exercise.path)
    const sections = article?.sections.filter(section => exercise.anchors.includes(section.anchor))
    if (!sections || sections.length !== exercise.anchors.length) {
      throw new HTTPException(404, { message: '未找到练习与自查标准，请先同步知识库。' })
    }
    const fallback = () => c.json({ source: 'author' as const, ...exercise.hint })
    const job = acquire(c, 'grammar')
    if (!job) return fallback()
    try {
      const hint = await job.live.grammarHelp(attempt, sections, c.req.raw.signal)
      return c.json({ source: 'ai' as const, ...hint })
    } catch {
      return fallback()
    } finally { job.turn.release() }
  })
  app.notFound(c => c.json({ error: { code: 'NOT_FOUND', message: '接口不存在。', requestId: c.get('requestId') } }, 404))
  app.onError((error, c) => {
    if (error instanceof Throttled) {
      c.header('Retry-After', String(error.retryAfter))
      return c.json({ error: { code: error.duplicate ? 'DUPLICATE' : 'RATE_LIMIT', message: '请求过于频繁，请稍后重试。', requestId: c.get('requestId') } }, error.duplicate ? 409 : 429)
    }
    if (error instanceof z.ZodError) return c.json({ error: { code: 'VALIDATION_ERROR', message: '请求参数不符合接口约定。', requestId: c.get('requestId') } }, 400)
    if (error instanceof HTTPException) return c.json({ error: { code: 'REQUEST_ERROR', message: error.message, requestId: c.get('requestId') } }, error.status)
    console.error('Unhandled request error', c.get('requestId'))
    return c.json({ error: { code: 'INTERNAL_ERROR', message: '服务暂时不可用。', requestId: c.get('requestId') } }, 500)
  })
  return app
}
