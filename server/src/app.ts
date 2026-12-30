import { engineeringReply } from './engineering.js'
import { verifications } from '../../shared/ai/activities.js'
import { adviceSchema, compare, localReview, reviewPath, reviewRequest } from '../../shared/ai/experimentReview.js'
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
import { crossReference, supplement } from './supplement.js'
import { compareEvidence } from './comparison.js'
import { verificationIntent, verificationReading, verificationRef } from './verification.js'
import { answer, directAnswer, recoveryAnswer, recoveryFollowUp } from './direct.js'
import { fixedSources, locations, lookup, readingTrace } from './chatTrace.js'
import { situation, situations, explainedTopic, recoveryGoal } from '../../shared/ai/discovery.js'
import { siteIntent } from './siteContext.js'
import { localChat, localReading, localHint, type FallbackReason } from './fallback.js'
import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { type Knowledge, contractVersion, compareEdit, decisionRef, recoveryChoice, selectionSchema, sourceReference, sourceReferenceSchema } from '../../shared/ai/contracts.js'
import { eventResponse } from './stream.js'
import { createLiveService, type AIContext, type AIService } from './llm.js'
import type { Config } from './config.js'
import { inlineReading } from './inlineReading.js'
import { resolveSources } from './knowledge.js'
import { isAllowedOrigin } from './origins.js'
import { createProjectFeed } from './activity.js'
import { codexWorking } from './codexPresence.js'
import { createPublicPresence } from './publicPresence.js'
import { activityPath, dailyMoodHeader, isTrack, poseHeader, publicActivityHeader, restPoses, stretchHeader, taskHeader, trackHeader, workingHeader, writingHeader, type DeskPresence, type RestPose, type Track } from '../../shared/activity.js'
import { createActivityStream } from './activityStream.js'
import { createWorkStretch } from './workStretch.js'
import { createDailyMood } from './dailyMood.js'
import { deskCatPath } from '../../shared/deskCat.js'
import { weatherPath, type DeskWeather } from '../../shared/deskWeather.js'
import { catRequest, createCatCounter } from './deskCat.js'
import { publicArticles } from './articleSearch.js'
import { changesTopic, followUpSource, resolveReading, textOnly, type Reading } from './chatReference.js'
import { eventLoopActions, eventLoopExercises, eventLoopExerciseIds, eventLoopPath } from '../../shared/ai/eventLoopLesson.js'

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
const eventLoopHelpRequest = chatRequest.extend({ exercise: z.enum(eventLoopExerciseIds), action: z.enum(eventLoopActions) })
const deskPresence = z.strictObject({
  working: z.boolean(), writing: z.literal(true).optional(), task: z.literal('testing').optional(), track: z.custom<Track>(isTrack).optional(),
}).refine(value => value.writing || value.task || value.track)
  .or(z.strictObject({ working: z.literal(false), pose: z.enum(restPoses) }))

function decodePresence(body: string) {
  if (body === '0' || body === '1') return body
  try {
    const value = deskPresence.safeParse(JSON.parse(body)).data
    if (value && JSON.stringify(value) === body) return value
  } catch { return }
}

async function jsonBody(request: Request): Promise<unknown> {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new HTTPException(415, { message: '请使用 application/json。' })
  try { return await request.json() } catch { throw new HTTPException(400, { message: '请求不是有效 JSON。' }) }
}

type Env = { Variables: { requestId: string; identity?: ReturnType<Budget['identify']> } }
type Events = AsyncGenerator<UIMessageChunk>

type LocalResponse = (reason: FallbackReason, report?: ReportTrace) => Events

// These cards come from the same snapshot as the prompt, never from a model-supplied URL.
async function* withEvidence(events: Events, reading: Reading | undefined, plain: boolean, report?: ReportTrace, direct = false): Events {
  if (!reading) return yield* events
  const references = reading.sources.map(sourceReference)
  for await (const part of events) {
    if (part.type !== 'start') { yield part; continue }
    yield { ...part, messageMetadata: { contractVersion, references, continued: reading.continued,
      verification: reading.verification, direct: direct || undefined } }
    if (!plain) {
      report?.({ stage: 'evidence', count: reading.sources.length, passages: locations(reading.sources) })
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

export function createApp(context: AIContext, config: Config, service?: AIService | ((turn: Turn) => AIService),
  projectFeed = createProjectFeed(), localDesk: {
    releaseId?: string
    music?: () => Promise<Track | undefined>
    writing?: () => boolean
    testing?: () => Promise<boolean>
    deploying?: () => Promise<boolean>
    rest?: (busy: boolean) => Promise<RestPose | undefined>
    weather?: () => Promise<DeskWeather | undefined>
  } = {}) {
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
    reading?: Reading, plain = false, trace = false) {
    const job = acquire(c, endpoint)
    return eventResponse((signal, report) => {
      // Wait for the first pull so the stream controller exists even without a live job.
      async function* local(reason: FallbackReason) {
        if (trace) {
          report({ stage: 'fallback', reason })
          if (!job && reading) report(readingTrace(reading))
        }
        yield* fallback(reason, trace ? report : undefined)
      }
      const events = job
        ? guardedStream(job.turn, run(job.live, signal, report), local)
        : local(config.AI_ENABLED && c.get('identity') ? 'quota' : 'offline')
      // Send verified sources immediately. They survive a timeout without suppressing the fallback text.
      return withEvidence(events, reading, plain, trace ? report : undefined)
    }, c.req.raw.signal, () => job?.turn.release())
  }
  const app = new Hono<Env>()
  const { presenceFolder, CODEX_PRESENCE_PUBLIC_KEY: publicKey } = config
  const published = publicKey ? createPublicPresence(publicKey) : undefined
  const stretches = createWorkStretch()
  const moods = config.DESK_DAILY_MOOD ? createDailyMood() : undefined
  async function readPresence(): Promise<DeskPresence | undefined> {
    if (published) {
      // Only the server's own switch can claim deployment, never a Mac submission.
      const deploying = await localDesk.deploying?.()
      const state = published.read()
      state.dailyMood = moods?.read()
      if ((state.working || state.writing || state.task) && stretches.visible()) state.stretch = true
      return deploying ? { ...state, pose: undefined, task: 'deploying' } : state
    }
    if (!presenceFolder) return
    const [working, track, testing, deploying] = await Promise.all([
      codexWorking(presenceFolder), localDesk.music?.(), localDesk.testing?.(), localDesk.deploying?.(),
    ])
    const writing = localDesk.writing?.() || undefined
    const task = deploying ? 'deploying' : testing ? 'testing' : undefined
    const busy = !!(working || writing || task)
    stretches.sample(busy, 25_000)
    moods?.sample({ working: working ?? false, track }, 25_000)
    if (working === undefined && !localDesk.music && !localDesk.writing && !localDesk.testing && !localDesk.deploying && !localDesk.rest) return
    const pose = await localDesk.rest?.(busy || !!track)
    return { working: working ?? false, writing, track, task, pose, stretch: stretches.visible() || undefined, dailyMood: moods?.read() }
  }
  const subscribe = createActivityStream(projectFeed, published || presenceFolder ? readPresence : undefined)
  const interact = createCatCounter(config)
  function clientAddress(c: Context<Env>) {
    const peer = c.env ? getConnInfo(c).remote.address : undefined
    const forwarded = c.req.header('X-Real-IP')
    return peer && peer === config.AI_TRUSTED_PROXY && forwarded && isIP(forwarded) ? forwarded : peer ?? 'local'
  }
  app.use('*', async (c, next) => {
    c.set('requestId', randomUUID())
    c.header('X-Request-Id', c.get('requestId'))
    const origin = c.req.header('Origin')
    if (origin && !isAllowedOrigin(origin, config)) return c.json({ error: { code: 'ORIGIN_DENIED', message: '来源未被允许。', requestId: c.get('requestId') } }, 403)
    await next()
  })
  app.use('*', cors({ credentials: true, origin: origin => isAllowedOrigin(origin, config) ? origin : undefined, allowMethods: ['GET', 'POST', 'OPTIONS'], allowHeaders: ['Content-Type', 'Idempotency-Key'], exposeHeaders: ['X-Request-Id', 'X-Portfolio-Contract', 'Retry-After', workingHeader, trackHeader, writingHeader, taskHeader, poseHeader, stretchHeader, dailyMoodHeader] }))
  // Independent of chat identity, cookies, usage records and model calls.
  app.post(activityPath + '/presence', bodyLimit({ maxSize: 2048 }), async c => {
    c.header('Cache-Control', 'no-store')
    if (!published) return c.body(null, 404)
    if (c.req.header('Origin')) return c.body(null, 403)
    if (c.req.header('Content-Type') !== 'text/plain' || !c.req.header('Content-Length')
      || c.req.header('Transfer-Encoding') || new URL(c.req.url).search) return c.body(null, 400)
    const value = decodePresence(await c.req.text())
    if (!value) return c.body(null, 400)
    if (!published.publish(c.req.header('Authorization'), value)) return c.body(null, 403)
    // Only an accepted update can advance the clock, never polling a cached status.
    const state = published.read()
    const maxGap = typeof value === 'string' ? 45_000 : 15_000
    stretches.sample(!!(state.working || state.writing || state.task), maxGap)
    moods?.sample(state, maxGap)
    c.header('X-Presence-Version', '2')
    c.header('X-Presence-Writing', '1')
    c.header('X-Presence-Testing', '1')
    c.header('X-Presence-Rest', '1')
    return c.body(null, 204)
  })
  // Public, read-only and shared. Visiting the home page never creates an AI session.
  app.get(activityPath, async c => {
    const origin = c.req.header('Origin')
    const local = !c.req.header(publicActivityHeader)
      && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(c.req.url).hostname)
      && (!origin || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin))
    const visible = !!published || local
    c.header('Vary', 'Accept')
    if (c.req.method === 'GET' && c.req.header('Accept') === 'text/event-stream') {
      const stream = subscribe(c.req.raw.signal, visible)
      if (stream) {
        c.header('Content-Type', 'text/event-stream; charset=utf-8')
        c.header('Cache-Control', 'private, no-store, no-transform')
        c.header('X-Accel-Buffering', 'no')
        return c.body(stream)
      }
    }
    const projects = await projectFeed()
    const presence = visible ? await readPresence() : undefined
    c.header('Cache-Control', presence ? 'private, no-store' : 'public, max-age=60')
    if (presence) c.header(workingHeader, presence.working ? '1' : '0')
    if (presence?.writing) c.header(writingHeader, '1')
    if (presence?.task) c.header(taskHeader, presence.task)
    if (presence?.pose) c.header(poseHeader, presence.pose)
    if (presence?.stretch) c.header(stretchHeader, '1')
    if (presence?.dailyMood) c.header(dailyMoodHeader, presence.dailyMood)
    if (presence?.track) c.header(trackHeader, encodeURIComponent(JSON.stringify(presence.track)))
    return c.json(projects)
  })
  app.get(weatherPath, async c => {
    c.header('Cache-Control', 'no-store')
    const weather = await localDesk.weather?.()
    return weather ? c.json(weather) : c.body(null, 204)
  })
  app.post(deskCatPath, bodyLimit({ maxSize: 256 }), async c => {
    c.header('Cache-Control', 'private, no-store')
    if (!c.req.header('Origin')) throw new HTTPException(403, { message: '缺少请求来源。' })
    const request = catRequest.parse(await jsonBody(c.req.raw))
    try {
      return c.json(interact(request, clientAddress(c)))
    } catch (error) {
      if (error instanceof Throttled) throw error
      console.warn('Desk cat counter unavailable', c.get('requestId'))
      throw new HTTPException(503, { message: '暂时无法统计互动人数。' })
    }
  })
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store')
    if (budget) {
      try {
        const identity = budget.identify(clientAddress(c), getCookie(c, 'jay_ai'))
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
  app.get('/health', c => c.json({ status: 'ok', provider: config.AI_ENABLED && budget ? 'bailian' : 'local', contractVersion, knowledgeVersion: context.knowledge.version, articleCount: context.knowledge.articleCount, releaseId: localDesk.releaseId }))
  app.get('/api/articles', async c => {
    const query = z.string().max(200).parse(c.req.query('q') || '')
    const knowledge = await context.knowledge.snapshot()
    return c.json({ articles: publicArticles(knowledge, query, config.AI_SECTION_SEARCH) })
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
  app.post(reviewPath, async c => {
    const request = reviewRequest.parse(await jsonBody(c.req.raw))
    const { comparison, revision, version } = request
    const target = verifications[comparison.id]
    if (version !== context.knowledge.version || revision !== target.revision ||
      !(await context.knowledge.article(target.path))?.sections.some(s => s.anchor === target.anchor)) {
      throw new HTTPException(409, { message: '实验版本已变化，请刷新后重试。' })
    }
    const facts = compare(comparison)
    const local = localReview(comparison, version, facts)
    const job = acquire(c, 'chat')
    if (!job) return c.json(local)
    try {
      const advice = adviceSchema.parse(await job.live.review(request, facts, c.req.raw.signal))
      if (job.turn.blocked || !facts.options.some(o => o.change === advice.change)) return c.json(local)
      return c.json({ ...local, source: 'model', advice })
    } catch {
      return c.json(local)
    } finally { job.turn.release() }
  })
  app.post('/api/chat', async c => {
    const request = chatRequest.extend({ redirectGoal: recoveryChoice.optional(), correction: decisionRef.optional(), reselect: compareEdit.optional(), previousDecision: decisionRef.optional(),
      selection: selectionSchema.optional(), explore: exploreSchema.optional(), agent: z.boolean().optional(), trace: z.boolean().optional() }).parse(await jsonBody(c.req.raw))
    if (request.messages.at(-1)?.role !== 'user') throw new HTTPException(400, { message: '最后一条消息必须是用户文本。' })
    // Ignore assistant and tool content from old clients before it reaches any service.
    const turns = request.messages.flatMap(({ role, parts }) => {
      if (role !== 'user') return []
      const text = z.array(textPart).min(1).parse(parts).map(part => part.text).join('\n')
      return [{ role, content: z.string().trim().min(1).max(2000).parse(text) }]
    })
    const query = turns.at(-1)?.content
    if (!query) throw new HTTPException(400, { message: '请输入问题。' })
    const redirect = request.redirectGoal
    if (redirect && (request.correction || request.reselect || request.reference || request.selection || request.explore
      || turns.length !== 1 || !recoveryGoal(query) || textOnly(query)))
      throw new HTTPException(400, { message: '请从原断线问题重新选择。' })
    if (request.reselect && (request.correction || request.reference || request.selection || request.explore))
      throw new HTTPException(400, { message: '一次只能调整一组依据。' })
    const openExperiment = (reading: Reading, title: string) => eventResponse(async function* (_signal, report) {
      if (request.trace) report({ stage: 'route', mode: 'direct', task: 'experiment' })
      yield* withEvidence(answer('「' + title + '」可以在本地模拟。'), reading, false, request.trace ? report : undefined, true)
    }, c.req.raw.signal)
    if (request.selection) {
      const { selection } = request
      const article = await context.knowledge.article(selection.path)
      const reading = inlineReading(article, context.knowledge.version, selection, query)
      if (!reading) throw new HTTPException(409, { message: '无法核对原文，请重新选择或改问整节。' })
      const intent = verificationIntent(query, reading.sources[0])
      if (intent) {
        const target = await context.knowledge.article(intent.target.path)
        if (target?.sections.some(s => s.anchor === intent.target.anchor)) {
          reading.verification = verificationRef(intent.target, context.knowledge.version)
          if (intent.direct) return openExperiment(reading, intent.target.title)
        }
      }
      return liveResponse(c, 'chat', (live, signal) => live.chat(turns.slice(-4), signal, { reading }),
        reason => localChat(reason, [], '请点开下方原文，逐一核对适用条件。'), reading)
    }
    if (request.explore) {
      const facts = explainFacts(request.explore)
      return liveResponse(c, 'chat', (live, signal) => live.chat(turns, signal, { exploration: facts, agent: request.agent }),
        reason => localChat(reason, [], facts.summary + ' ' + facts.hint))
    }
    const snapshot = await context.knowledge.snapshot()
    const currentGoal = recoveryGoal(query)
    const recovery = !request.reference && !request.correction && !request.reselect &&
      (redirect?.target ?? currentGoal ?? recoveryFollowUp(turns.at(-2)?.content ?? '', query))
    if (recovery) return eventResponse(async function* (_signal, report) {
      if (request.trace) report({ stage: 'route', mode: 'direct', task: 'recovery' })
      if (redirect && redirect.version !== snapshot.version) {
        yield* answer('资料版本已变化，请重新提问以核对最新入口。')
        return
      }
      yield* recoveryAnswer(snapshot, recovery, textOnly(query), request.trace ? report : undefined, !!currentGoal)
    }, c.req.raw.signal)
    const comparison = !request.reference && !request.correction && compareEvidence(snapshot, query, request.reselect)
    if (request.reselect && !comparison) throw new HTTPException(400, { message: '无法识别原比较问题。' })
    if (comparison) return eventResponse(async function* (_signal, report) {
      const { text, references, verification, comparison: card } = comparison
      if (request.trace) {
        report({ stage: 'route', mode: 'direct', task: 'compare' })
        const passages = card?.groups.flatMap(g => {
          const proof = g.choices.find(c => c.id === g.selected)
          if (!proof) return []
          const { path, anchor } = proof.location === 'bm25' ? { path: '/inside/', anchor: 'bm25' } : proof.location
          return [{ path, anchor, chunkId: proof.id }]
        })
        if (passages) report({ stage: 'evidence', count: passages.length, passages })
      }
      yield* answer(text, undefined, { comparison: card, verification, references })
    }, c.req.raw.signal)
    const decision = !request.reference && engineeringReply(snapshot, query, request)
    if (decision) return eventResponse(async function* (_signal, report) {
      if (request.trace) report({ stage: 'route', mode: 'direct', task: 'decision' })
      yield* answer(decision.text, undefined, { decision: decision.card })
    }, c.req.raw.signal)
    const prior = request.previousSources ?? []
    const enhanced = config.AI_SECTION_SEARCH
    const direct = directAnswer(query, snapshot, context.profile, request.previousTopic, undefined, [], enhanced)
    const scene = situation(query)
    const site = scene || explainedTopic(query) ? undefined : siteIntent(query, request.previousTopic)
    const intent = verificationIntent(query)
    const experiment = intent && (intent.direct || (!request.reference && !direct && !site))
      ? verificationReading(snapshot, intent.target) : undefined
    if (scene === 'cancel' && experiment?.sources[0]) experiment.sources[0].showGuide = true
    if (experiment && intent?.direct) return openExperiment(experiment, intent.target.title)
    const resolve = () => {
      if (experiment) return { reading: experiment }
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
    if (reading && !experiment && reading.continued) {
      const match = verificationIntent(query, reading.sources[0])
      if (match) reading.verification = verificationReading(snapshot, match.target)?.verification
    }
    // Only a resolved example (including the answer to a clarification) can offer a replay.
    const source = reading?.sources[0]
    if (reading?.sources.length === 1 && !reading.verification && source?.showGuide && source.path === situations.shared.path && !textOnly(query)) {
      const target = source.anchor === situations.shared.anchor ? verifications.counter
        : source.anchor === situations.wrong.anchor ? verifications.album : undefined
      if (target) reading.verification = verificationReading(snapshot, target)?.verification
    }
    const clarification = 'clarify' in resolution && resolution.clarify
    if (clarification) return eventResponse(async function* (_signal, report) {
      if (request.trace) report({ stage: 'route', mode: 'direct', task: 'clarify' })
      yield* withEvidence(answer(clarification), reading, true, undefined, true)
    }, c.req.raw.signal)
    const immediate = direct ?? (resolution.notice && directAnswer(query, snapshot, context.profile, undefined,
      resolution.notice, textOnly(query) ? [] : resolution.choices))
    if (immediate) return eventResponse(async function* (_signal, report) {
      if (request.trace) report({ stage: 'route', mode: 'direct' })
      yield* immediate(request.trace ? report : undefined)
    }, c.req.raw.signal)
    if (reading && !reading.comparison && !reading.continued && !reading.verification && reading.sources.length === 1
      && reading.sources[0] && crossReference(reading.sources[0])) {
      const job = config.AI_CROSS_REFERENCE ? acquire(c, 'chat') : undefined
      return eventResponse(async function* (signal, report) {
        const observe = request.trace ? report : undefined
        observe?.({ stage: 'route', mode: job ? 'live' : 'direct', task: 'supplement' })
        observe?.(readingTrace(reading))
        if (job) job.turn.onModelCall = () => observe?.({ stage: 'model', questions: 1, sources: 1 })
        const result = await supplement(snapshot, query, reading.sources, {
          signal, prices: config, review: job?.live.reviewGap,
          blocked: () => job?.turn.blocked ?? (config.AI_CROSS_REFERENCE && config.AI_ENABLED), beforeRead: () => job?.turn.tool(),
        })
        if (signal.aborted) return
        const extra = result.sources.slice(1)
        if (result.trace.tools) observe?.({ stage: 'search', method: 'tool', duration: Math.round(result.trace.elapsed),
          paths: extra.map(s => s.path), passages: locations(extra) })
        const { remaining, reason, target } = result.trace
        observe?.({ stage: 'supplement', target: target ?? '', reason,
          remainingReads: remaining.reads, remainingMs: Math.floor(remaining.milliseconds) })
        const plain = textOnly(query)
        const origin = result.trace.missing
        const lead = origin ? '原文写明“' + origin.slice(0, -1) + '”' + (plain ? '' : '【1】') + '。\n\n' : ''
        const conclusion = extra.length && !plain ? result.text.replace(/。?$/, '【2】。') : result.text
        yield* withEvidence(answer(lead + conclusion), { ...reading, sources: result.sources }, plain, observe, !job)
      }, c.req.raw.signal, () => job?.turn.release())
    }
    const history = changesTopic(query) || (reading && !reading.continued) ? turns.slice(-1) : turns
    const plain = textOnly(query)
    return liveResponse(c, 'chat', (live, signal, report) => live.chat(history, signal, {
      focus, reading, previousTopic: request.previousTopic, report: request.trace ? report : undefined,
    }), (reason, report) => {
      if (reading) return localChat(reason, [], plain ? reading.sources.map(s => s.excerpt).join('\n\n')
        : '可以展开摘录或打开对应的原文章节。')
      const articles = site ? [] : focus ? fixedSources(report, focus) : lookup(snapshot, query, report, false, enhanced)
      return plain ? localChat(reason, [], articles.map(s => s.excerpt).join('\n\n'))
        : localChat(reason, articles, undefined, site)
    }, reading, plain, request.trace)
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
