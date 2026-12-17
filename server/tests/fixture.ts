import { eventLoopExercises } from '../../shared/ai/eventLoopLesson.js'
import { siteIntent } from '../src/siteContext.js'
import { exploreSite } from '../../shared/explore/site.js'
import { localRoute } from '../../shared/explore/guide.js'
import type { ExploreContext } from '../../shared/explore/context.js'
import type { Plan } from '../../shared/explore/proposal.js'
import { proposalParts } from '../src/exploreAgent.js'
import type { AIService } from '../src/llm.js'
import type { ReportTrace } from '../../shared/ai/trace.js'
import { lookup, fixedSources } from '../src/chatTrace.js'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import type { UIMessageChunk } from 'ai'
import { articleSource, type KnowledgeReader } from '../src/knowledge.js'
import { debounceDemo } from '../src/demo.js'
import { contractVersion, insightSchema } from '../../shared/ai/contracts.js'
import type { Knowledge, Profile, Section, Source } from '../../shared/ai/contracts.js'
import { isSiteProjectQuestion } from '../src/chatReference.js'

export interface MockContext { knowledge: KnowledgeReader; profile: Profile; delayMs: number }

async function* textEvents(text: string, delayMs: number, signal: AbortSignal): AsyncGenerator<UIMessageChunk> {
  const id = randomUUID()
  yield { type: 'text-start', id }
  for (const chunk of text.match(/[\s\S]{1,16}/gu) || []) {
    if (signal.aborted) return
    if (delayMs) await delay(delayMs, undefined, { signal })
    yield { type: 'text-delta', id, delta: chunk }
  }
  yield { type: 'text-end', id }
}

function* toolEvents(name: string, input: unknown, output: unknown): Generator<UIMessageChunk> {
  const toolCallId = randomUUID()
  yield { type: 'tool-input-start', toolCallId, toolName: name }
  yield { type: 'tool-input-available', toolCallId, toolName: name, input }
  yield { type: 'tool-output-available', toolCallId, output }
}

function resumeSection(question: string): Section | undefined {
  if (/文章|博客|站内|联系|留言|offer|招聘|demo|防抖|沙盒|写.*组件|运行.*代码/i.test(question)) return undefined
  if (/教育|学历|毕业|大学|本科|专业/.test(question)) return 'education'
  if (/项目|采购|商城|迁移|动态表单|权限|租户|LCP|首屏|性能优化/i.test(question)) return 'projects'
  if (/技能|技术栈|擅长|Kubernetes|运维/i.test(question)) return 'skills'
  if (/经历|履历|工作经验|工作几年|多少年|上一份工作|公司|带.*人|管理.*人|团队|直属/.test(question)) return 'experience'
  if (/简历|介绍.*你|介绍.*Jay|你是谁|候选人|求职|薪资|到岗|GitHub|邮箱/i.test(question)) return 'overview'
  return undefined
}

export async function* chatEvents(query: string, context: MockContext, signal: AbortSignal, options: {
  intent?: ReturnType<typeof siteIntent>; report?: ReportTrace; previousQuery?: string; source?: Source; notice?: string
} = {}): AsyncGenerator<UIMessageChunk> {
  const { previousQuery = '', source, notice, report } = options
  yield { type: 'start', messageId: randomUUID(), messageMetadata: { contractVersion } }
  yield { type: 'start-step' }
  report?.({ stage: 'route', mode: 'live' })
  report?.({ stage: 'model' })
  const question = /继续|刚才|这篇|它的/.test(query) ? `${previousQuery} ${query}` : query
  const section = resumeSection(question)
  if (notice) {
    yield* textEvents(notice, context.delayMs, signal)
  } else if (source) {
    fixedSources(report, source)
    const sectionLabel = source.heading && source.heading !== source.title ? `的「${source.heading}」一节` : ''
    const excerpt = source.excerpt.match(/^.{1,150}?[。！？]/u)?.[0] ?? source.excerpt.slice(0, 150)
    const quote = excerpt ? `\n\n原文提到：\n\n> ${excerpt}${excerpt.length < source.excerpt.length && !/[。！？]$/.test(excerpt) ? '…' : ''}` : ''
    yield* textEvents(`你问的是《${source.title}》${sectionLabel}。${quote}`, context.delayMs, signal)
    yield* toolEvents('recommendArticles', { query }, { articles: [source] })
    yield { type: 'source-url', sourceId: source.path + source.anchor, url: source.path + (source.anchor ? `#${source.anchor}` : ''), title: source.title }
  } else if (options.intent) {
    yield* toolEvents('exploreSite', options.intent, exploreSite(options.intent))
    yield* textEvents('可以从下方选择一个入口。', context.delayMs, signal)
  } else if (isSiteProjectQuestion(query)) {
    yield* textEvents('站点的公开作品和工具集中在[项目页](/projects/)，可以从那里查看简介和项目链接。', context.delayMs, signal)
  } else if (/^(你好|您好|hello|hi)[！!。,.，\s]*$/i.test(question)) {
    yield* textEvents('你好，我是 Jay 的数字助手。你可以询问公开简历、查找站内文章，或让我展示一个 React 防抖 Demo。', context.delayMs, signal)
  } else if (section) {
    const content = section === 'overview'
      ? [context.profile.name, ...context.profile.links.map(link => `${link.label}：${link.url}`)]
      : context.profile[section]
    yield* textEvents(context.profile.intro + '\n\n' + (content.length ? content.join('\n\n') : '简历中未提及该部分信息，尚未填写。'), context.delayMs, signal)
    yield* toolEvents('showResumeSection', { section }, { section, profile: context.profile })
  } else if (/demo|沙盒|(?:写|做|展示|运行).*防抖|写.*组件|运行.*代码/i.test(question) &&
      (!/文章|博客|笔记|站内/.test(question) || /(?:打开|运行|启动|体验).*(?:demo|沙盒)/i.test(question))) {
    yield* textEvents('这是预设的 React 防抖示例。打开面板后可编辑代码，再点击运行预览。', context.delayMs, signal)
    yield* toolEvents('openInteractiveDemo', { topic: question }, debounceDemo)
  } else {
    const generic = /^(?:请(?:帮我|给我)?|帮我|给我)?(?:推荐(?:几篇|一些)?|有(?:哪些|什么)|看看)?(?:站内)?(?:博客文章|文章|博客|笔记)[？?！!。\s]*$/.test(question)
    const knowledge = await context.knowledge.snapshot()
    const found = generic ? fixedSources(report, undefined, knowledge) : lookup(knowledge, question, report)
    if (found.length) {
      yield* textEvents('我找到了这些站内文章。下面是匹配到的原文摘录，可以打开来源继续阅读。', context.delayMs, signal)
      yield* toolEvents('recommendArticles', { query: question }, { articles: found })
      for (const source of found) yield { type: 'source-url', sourceId: source.path + source.anchor, url: source.path + (source.anchor ? `#${source.anchor}` : ''), title: source.title }
    } else {
      yield* textEvents(knowledge.articles.length
        ? '目前没有找到匹配的站内内容。可以试试“闭包”“事件循环”，或询问我的简历、项目与联系方式。'
        : '文章知识库尚未导入。可以先查看简历资料或体验防抖 Demo；导入博客构建的知识文件后即可查询正文。', context.delayMs, signal)
    }
  }
  yield { type: 'finish-step' }
  yield { type: 'finish', finishReason: 'stop' }
}

export async function* insightEvents(article: Knowledge['articles'][number], version: string, delayMs: number, signal: AbortSignal): AsyncGenerator<UIMessageChunk> {
  yield { type: 'start', messageId: randomUUID() }
  yield { type: 'data-progress', data: { label: '正在提取文章章节…' }, transient: true }
  if (delayMs) await delay(delayMs * 5, undefined, { signal })
  const sections = article.sections.filter(section => section.text.trim())
  const excerpts = sections.slice(0, 3).map(section => section.text.slice(0, 180))
  const result = insightSchema.parse({
    articlePath: article.path, contentVersion: version,
    points: [excerpts[0] || article.description, excerpts[1] || article.description, excerpts[2] || '更多细节请通过下方来源阅读原文。'],
    nodes: [{ id: 'n0', label: article.title.slice(0, 100), parentId: null }, ...sections.slice(0, 5).map((section, i) => ({ id: `n${i + 1}`, label: section.heading.slice(0, 100), parentId: 'n0' }))],
    sources: sections.slice(0, 3).map(section => articleSource(article, section)),
  })
  yield { type: 'data-insight', data: result }
  yield { type: 'finish', finishReason: 'stop' }
}

// A deliberately limited offline vocabulary. Never interpret prose as executable steps.
export function mockPlan(query: string, context: ExploreContext): Plan | null | undefined {
  const text = query.replace(/\s/g, '').replace(/[。！!]+$/, '')
  if (/为什么|如何|怎么|解释|讲讲|会怎样|如果|假如|原理|不要改|别改|[？?]$/.test(text)) return
  if (/^(请|帮我)?(撤销|撤回|退回|回退|取消上一步)(上一步|上次操作|刚才的操作|刚才的调整|刚才|一步|操作)?$/.test(text)) return { type: 'undo' }
  if (/^(请|帮我)?重做(上一步|刚才的操作|一步)?$/.test(text)) return { type: 'redo' }
  if (/^(请|帮我)?(恢复原版|重置|恢复默认|还原)(参数)?$/.test(text)) return { type: 'reset' }
  if (/脚本|代码|网页|跳转|删除|https?:|执行|发送|上传|下载/.test(text)) return null
  const plan: Plan = { type: 'set' }
  const values: NonNullable<Plan['values']> = {}
  const cat = context.feature === 'interactive-cat'
  if (cat ? /图谱|曲线|控制点|起点|终点/.test(text) : /小猫|转头|瞳孔|胡须/.test(text)) return null
  if (/对比|比较/.test(text)) plan.compare = !/(取消|关闭|停止|不要|退出|关掉).{0,3}(对比|比较)/.test(text)
  if (/辅助线|视线|切线|控制点与切线/.test(text)) {
    if (/隐藏|关闭|关掉|不显示/.test(text)) values.guides = false
    else if (/显示|打开|开启/.test(text)) values.guides = true
  }
  if (cat) {
    if (/更灵敏|灵敏一点|调灵敏/.test(text)) {
      values.rotation = Number(context.values.rotation) + 4
      values.radius = Number((Number(context.values.radius) + .5).toFixed(1))
    }
    if (/别转头|不要转头|不转头|头不动|头别动|头保持不动|只动眼|只让眼睛|关闭转头|转头关掉/.test(text)) values.rotation = 0
    if (/反向/.test(text)) values.direction = 'away'
    else if (/正向|跟随光点/.test(text)) values.direction = 'toward'
  } else {
    if (/横向|水平/.test(text)) values.axis = 'horizontal'
    else if (/纵向|垂直/.test(text)) values.axis = 'vertical'
  }
  const names = cat ? { rotation: '转头|转角|头部旋转', radius: '瞳孔|半径', shift: '胡须|鼻尖|位移' }
    : { first: '起点|第一个控制点', second: '终点|第二个控制点' }
  let matched = 0
  for (const [key, name] of Object.entries(names)) {
    const match = text.match(new RegExp('(?:' + name + ')(?:控制距离|角度|幅度|活动半径|半径|位移|距离|的|与鼻尖)*(?:设置为|设为|改为|改成|调到|调成|调整到|调整为|为|到|增加|减少)?(-?[0-9]+[.]?[0-9]*)'))
    if (!match) continue
    matched++
    const delta = match[0].includes('增加') ? 1 : match[0].includes('减少') ? -1 : 0
    const value = Number(match[1])
    Object.assign(values, { [key]: delta ? Number((Number(context.values[key]) + delta * value).toFixed(8)) : value })
  }
  if (matched !== (text.match(/-?\d+(?:\.\d+)?/g)?.length ?? 0)) return null
  if (Object.keys(values).length) plan.values = values
  if (plan.values || plan.compare !== undefined) return plan
  if (/调整|调到|改成|演示|设置|帮我/.test(text)) return null
}

export async function* mockProposal(context: ExploreContext, raw: unknown): AsyncGenerator<UIMessageChunk> {
  yield { type: 'start', messageId: randomUUID(), messageMetadata: { contractVersion } }
  yield* proposalParts(context, raw)
  yield { type: 'finish', finishReason: 'stop' }
}

export function createFixtureService(context: MockContext): AIService {
  return {
    async *chat(messages, signal, { focus: source, exploration: facts, agent, report, previousTopic, reading }) {
      let notice: string | undefined
      if (reading) {
        report?.({ stage: 'route', mode: 'live' })
        report?.(reading.event ?? { stage: 'search', method: 'reference', duration: 0, paths: reading.sources.map(s => s.path) })
        report?.({ stage: 'model' })
        yield { type: 'start', messageId: randomUUID() }
        const summary = reading.sources.map(s => '《' + s.title + '》的「' + s.heading + '」一节').join('和')
        yield* textEvents('你问的是' + summary + '。', context.delayMs, signal)
        yield { type: 'finish', finishReason: 'stop' }
        return
      }
      const questions = messages.filter(turn => turn.role === 'user')
      const query = questions.at(-1)?.content ?? ''
      if (facts) {
        const plan = agent ? mockPlan(query, facts.snapshot) : undefined
        if (plan !== undefined) return yield* mockProposal(facts.snapshot, plan)
        const extra = /源码|实现/.test(query) ? facts.file + ' · ' + facts.note : facts.hint
        notice = facts.summary + '\n\n' + extra
      }
      yield* chatEvents(query, context, signal, { source, notice, report, intent: siteIntent(query, previousTopic), previousQuery: questions.at(-2)?.content })
    },
    insights: (article, signal) => insightEvents(article, context.knowledge.version, context.delayMs, signal),
    async guide(goal) { return { steps: localRoute(goal) } },
    async grammarHelp() { throw new Error('Exercise the authored fallback') },
    async *eventLoopHelp(focus) {
      const question = Object.values(eventLoopExercises).find(item => item.focus === focus)
      if (!question) throw new Error('Unknown exercise')
      yield { type: 'start', messageId: randomUUID() }
      yield { type: 'data-eventLoopHelp', data: { text: question.hint } }
      yield { type: 'finish', finishReason: 'stop' }
    },
  }
}
