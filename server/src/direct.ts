import { randomUUID } from 'node:crypto'
import type { UIMessageChunk } from 'ai'
import { contractVersion, sourceReference, type PortfolioMessage, type RecoveryCard, type Knowledge, type Profile, type Source } from '../../shared/ai/contracts.js'
import type { CatalogTrace, ReportTrace } from '../../shared/ai/trace.js'
import { searchKey, sourceLimit } from '../../shared/ai/ranking.js'
import { recoveryGoal, recoveryLabels, requestedTopic, situation } from '../../shared/ai/discovery.js'
import { catalogSources, nodeDestination, situationSource } from './articleSearch.js'
import { retrieve } from './retrieval.js'
import { exploreSite, site } from '../../shared/explore/site.js'
import { assistantProjects, coach, projectPath, site as siteProject } from '../../src/content/projects.js'
import { locations, lookup } from './chatTrace.js'
import { articleSource, versionedSource } from './knowledge.js'
import { siteIntent } from './siteContext.js'
import type { SiteId } from '../../shared/ai/siteTool.js'

type Card =
  | { toolName: 'exploreSite'; input: Parameters<typeof exploreSite>[0]; output: ReturnType<typeof exploreSite> }
  | { toolName: 'showResumeSection'; input: { section: 'overview' }; output: { section: 'overview'; profile: Profile } }
  | { toolName: 'recommendArticles'; input: { query: string }; output: { articles: Source[] } }

type Details = Pick<NonNullable<PortfolioMessage['metadata']>, 'decision' | 'recovery' | 'comparison' | 'verification' | 'references'>

export async function* answer(text: string, card?: Card, details?: Details): AsyncGenerator<UIMessageChunk> {
  const id = randomUUID()
  yield { type: 'start', messageId: randomUUID(), messageMetadata: { contractVersion, direct: true, ...(details && { ...details, continued: false }) } }
  yield { type: 'text-start', id }
  yield { type: 'text-delta', id, delta: text }
  yield { type: 'text-end', id }
  if (card) {
    const toolCallId = randomUUID()
    yield { type: 'tool-input-available', toolCallId, toolName: card.toolName, input: card.input }
    yield { type: 'tool-output-available', toolCallId, output: card.output }
    if (card.toolName === 'recommendArticles') for (const source of card.output.articles) {
      const url = source.path + (source.anchor ? '#' + source.anchor : '')
      yield { type: 'source-url', sourceId: url, url, title: source.title }
    }
  }
  yield { type: 'finish', finishReason: 'stop' }
}

// A short follow-up can refine the last matching question, never an unrelated conversation.
export function recoveryFollowUp(previous: string, query: string) {
  if (!recoveryGoal(previous)) return
  const text = query.replace(/[\s。？?!！]/g, '').replace(/^(?:我想|改成|换成|我要)/, '')
  if (/^(?:模拟|试试|动手|模拟断线)$/.test(text)) return 'coach'
  if (/^(?:看)?(?:恢复)?(?:代码|源码|教程)$/.test(text)) return 'code'
  if (/^(?:先)?(?:解释|讲讲)?原理$/.test(text)) return 'explain'
  return (Object.keys(recoveryLabels) as Array<keyof typeof recoveryLabels>).find(key => recoveryLabels[key] === text)
}

export function recoveryAnswer(knowledge: Knowledge, target: RecoveryCard['target'], plain: boolean, report: ReportTrace | undefined, canEdit: boolean) {
  const recovery = canEdit ? { version: knowledge.version, target } : undefined
  if (target === 'choose' && !plain)
    return answer('面试中途断线了。你想自己试一次，查恢复会话的代码，还是先弄懂为什么有的回复能找回来？', undefined, { recovery })
  if (target === 'coach' && !plain)
    return answer('断线后能否找回回复，取决于服务器有没有保存。去[面试教练 · 模拟断线](' + projectPath(coach.id) +
      ')，分别选「回执丢失」和「提交前停止」，点「模拟刷新」对比结果。', undefined, { recovery })

  const source = situationSource(knowledge, 'restore')
  if (!source?.heading?.includes('loadSession') || !source.excerpt.includes('ownerId 和 sessionId')
    || !source.excerpt.includes('如果提交已成功，只是回执丢了，刷新仍能读到。提交前停止就没有那一轮。'))
    return answer('当前版本缺少恢复会话的原文，暂时无法核对。')
  const article = versionedSource(knowledge, source)
  const text = target === 'code'
    ? '在 SDK 教程的「取回历史」看 loadSession。它按用户和会话读取已保存的消息，再按原顺序恢复。'
    : '没收到回执，也可能已经保存。服务器提交后才断线，刷新还能读到这条回复。提交前就停止，刷新也找不回这一轮。'
  report?.({ stage: 'evidence', count: 1, passages: locations([article]) })
  return answer(text, plain ? undefined : { toolName: 'recommendArticles', input: { query: '' }, output: { articles: [article] } },
    { recovery: plain ? undefined : recovery, references: [sourceReference(article)] })
}

// Only match unambiguous requests. A request for an explanation still needs the normal answer path.
export function directAnswer(query: string, knowledge: Knowledge, profile: Profile, previous?: SiteId, notice?: string, candidates: Source[] = [], enhanced = true) {
  if (notice) return (report?: ReportTrace) => {
    if (candidates.length) report?.({ stage: 'search', method: 'list', basis: 'choices', duration: 0,
      paths: candidates.map(s => s.path), passages: locations(candidates) })
    return answer(notice + (candidates.length ? '\n\n' + candidates.map((s, i) => (i + 1) + '. 《' + s.title + '》').join('\n') : ''), candidates.length ? {
      toolName: 'recommendArticles', input: { query: '' }, output: { articles: candidates },
    } : undefined)
  }
  const normalized = query.normalize('NFKC').toLowerCase()
  const text = normalized.replace(/\s+/g, '').replace(/[。!?.]+$/, '').replace(/^(?:请)?(?:帮我|给我)?/, '')
  if (/^(你好|您好|hi|hello|嗨|你是谁|阿橘你好)$/.test(text)) return () =>
    answer('你好，我是阿橘，Jay 的 AI 向导。可以告诉我你想学什么，或者先[浏览文章](/posts/)。')
  if (text === '有哪些值得一读的文章') {
    const articles = knowledge.articles
      .flatMap(article => article.featuredOrder === undefined ? [] : [{ article, order: article.featuredOrder }])
      .sort((a, b) => a.order - b.order)
      .slice(0, 5)
      .map(({ article }) => versionedSource(knowledge, articleSource(article)))
    if (!articles.length) return () => answer('可以先[浏览全部文章](/posts/)，也可以告诉我你想学什么。')
    return (report?: ReportTrace) => {
      report?.({ stage: 'search', method: 'list', basis: 'featured', duration: 0,
        paths: articles.map(s => s.path), passages: locations(articles) })
      return answer('可以从 Jay 精选的这几篇读起。你也可以告诉我感兴趣的主题，我再帮你找。', {
        toolName: 'recommendArticles', input: { query: '精选文章' }, output: { articles },
      })
    }
  }
  if (text === 'jay做过哪些有趣的项目') {
    const projects = assistantProjects.map(project => '- [' + project.title + '](' + projectPath(project.id) + ')　' + project.summary)
    return () => answer(projects.join('\n') + '\n\n去[项目页](/projects/)看源码和在线体验。')
  }
  if (/^(?:我想)?(?:看看|查看|打开|有哪些|有什么|你有哪些|你有什么|带我看)(?:你的|你做的|本站的?|jay的)?(?:项目|作品)(?:页|列表)?$/.test(text))
    return () => answer('Jay 的作品、源码和在线体验都在[项目页](/projects/)。')
  if (/^(?:介绍一下jay(?:的技术背景)?|jay是谁|查看jay的公开简介|看看jay的简介)$/.test(text))
    return () => answer(`可以从两个例子了解 Jay。看[阿橘怎么找文章](${projectPath(siteProject.id)})，或试试[面试教练断线后会怎样](${projectPath(coach.id)})。`, {
      toolName: 'showResumeSection', input: { section: 'overview' }, output: { section: 'overview', profile },
    })
  if (/^(?:(?:怎么|如何|我想)?联系(?:你|jay)|(?:你的|jay的)?(?:github|联系方式))$/.test(text))
    return () => answer('这里只展示 Jay 公开的资料和链接。', {
      toolName: 'showResumeSection', input: { section: 'overview' }, output: { section: 'overview', profile },
    })
  const scene = situation(query)
  if (scene === 'coach') return
  if (/解释|怎么做|如何实现|原理|为什么|区别|对比|分析|总结|讲讲|并且|不要|不用|别给|别打开|不想/.test(text)) return
  const node = nodeDestination(knowledge, query)
  const list = requestedTopic(query)
  const navigate = scene && scene !== 'clarify' && (list || /^(?:打开|查看|带我去|我想试试)/.test(text))
  const destination = node ?? (navigate ? situationSource(knowledge, scene) : undefined)
  if (destination) return (report?: ReportTrace) => {
    const articles = [versionedSource(knowledge, destination)]
    report?.({ stage: 'search', method: 'list', duration: 0, paths: [destination.path], passages: locations(articles) })
    return answer('可以直接看《' + destination.title + '》里的「' + destination.heading + '」。', {
      toolName: 'recommendArticles', input: { query }, output: { articles },
    })
  }
  if (scene) return
  const intent = siteIntent(query, previous)
  if (intent && /^(?:打开|进入|看看|去看|定位|观察|带我|推荐相关|相关主题|还能探索|接着看|启动)/.test(text)
    && !/文章|笔记|博客里|怎么|为何|如何|介绍|顺便|然后|[，,、]/.test(text)) {
    const entry = site[intent.topic]
    const reply = intent.action === 'guide' ? '先预览路线，确认后再开始。'
      : intent.action === 'related' ? '可以接着探索这些相关主题。'
      : intent.action === 'locate' ? '点击定位，观察页面上的原件。' : entry.tryIt
    return () => answer(reply, { toolName: 'exploreSite', input: intent, output: exploreSite(intent) })
  }
  const named = /^(?:打开|我想看|带我读|读一读|查看|看看|找一篇|请推荐)《?([^《》]{1,48})》?$/.exec(text)?.[1]
  const exact = knowledge.articles.find(item => searchKey(item.title) === named)
  const term = exact?.title ?? list
  if (term && (exact || !/介绍|分析|并|[，,、]/.test(term))) return (report?: ReportTrace) => {
    const alias = !exact && knowledge.articles.find(item => item.aliases?.some(name => searchKey(name) === searchKey(term)))
    const articles = alias
      ? [versionedSource(knowledge, articleSource(alias))]
      : recommendations(knowledge, term, enhanced, report)
    if (alias) report?.({ stage: 'search', method: 'list', basis: 'alias', duration: 0,
      paths: [alias.path], passages: locations(articles) })
    const first = articles[0]
    if (!first) return answer('没有找到匹配的文章。可以换一个关键词，或[浏览文章](/posts/)。')
    const reason = first.heading && first.heading !== first.title && first.description && first.description.length <= 100
      ? first.description : '可以展开原文摘录，或打开对应章节。'
    return answer('推荐《' + first.title + '》。' + reason, {
      toolName: 'recommendArticles', input: { query: term }, output: { articles },
    })
  }
}

function recommendations(knowledge: Knowledge, term: string, enhanced: boolean, report?: ReportTrace) {
  const start = performance.now()
  let catalog: CatalogTrace | undefined
  const matches = catalogSources(knowledge, term, enhanced, report ? result => { catalog = result } : undefined)
  if (!matches.length) return lookup(knowledge, term, report, false, enhanced)
  // A topic can also have related passages. Only extend the list if both searches agree on the lead page.
  if (enhanced && matches.length < sourceLimit) {
    const related = retrieve(knowledge, term)
    if (related[0]?.path === matches[0]?.path) {
      matches.push(...related.filter(item => !matches.some(hit => hit.path === item.path)).slice(0, sourceLimit - matches.length))
    }
  }
  const sources = matches.map(source => versionedSource(knowledge, source))
  report?.({ stage: 'search', method: 'list', version: knowledge.version, catalog, duration: Math.round(performance.now() - start),
    paths: sources.map(s => s.path), passages: locations(sources) })
  return sources
}
