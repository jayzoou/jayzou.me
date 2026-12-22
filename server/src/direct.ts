import { randomUUID } from 'node:crypto'
import type { UIMessageChunk } from 'ai'
import { contractVersion, type Knowledge, type Profile, type Source } from '../../shared/ai/contracts.js'
import { type ReportTrace } from '../../shared/ai/trace.js'
import { searchKey, sourceLimit } from '../../shared/ai/ranking.js'
import { catalogSources, requestedTopic } from './articleSearch.js'
import { retrieve } from './retrieval.js'
import { exploreSite, site } from '../../shared/explore/site.js'
import { assistantProjects, coach, projectPath, site as siteProject } from '../../src/content/projects.js'
import { fixedSources, lookup } from './chatTrace.js'
import { articleSource } from './knowledge.js'
import { siteIntent } from './siteContext.js'
import type { SiteId } from '../../shared/ai/siteTool.js'

type Card =
  | { toolName: 'exploreSite'; input: Parameters<typeof exploreSite>[0]; output: ReturnType<typeof exploreSite> }
  | { toolName: 'showResumeSection'; input: { section: 'overview' }; output: { section: 'overview'; profile: Profile } }
  | { toolName: 'recommendArticles'; input: { query: string }; output: { articles: Source[] } }

async function* answer(text: string, card?: Card): AsyncGenerator<UIMessageChunk> {
  const id = randomUUID()
  yield { type: 'start', messageId: randomUUID(), messageMetadata: { contractVersion, direct: true } }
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

// Only match unambiguous requests. A request for an explanation still needs the normal answer path.
export function directAnswer(query: string, knowledge: Knowledge, profile: Profile, previous?: SiteId, notice?: string, candidates: Source[] = [], enhanced = true) {
  if (notice) return () => answer(notice + (candidates.length ? '\n\n' + candidates.map((s, i) => (i + 1) + '. 《' + s.title + '》').join('\n') : ''), candidates.length ? {
    toolName: 'recommendArticles', input: { query: '' }, output: { articles: candidates },
  } : undefined)
  const normalized = query.normalize('NFKC').toLowerCase()
  const text = normalized.replace(/\s+/g, '').replace(/[。!?.]+$/, '').replace(/^(?:请)?(?:帮我|给我)?/, '')
  if (/^(你好|您好|hi|hello|嗨|你是谁|阿橘你好)$/.test(text)) return () =>
    answer('你好，我是阿橘，Jay 的 AI 向导。可以告诉我你想学什么，或者先[浏览文章](/posts/)。')
  if (text === '有哪些值得一读的文章') {
    const articles = knowledge.articles
      .flatMap(article => article.featuredOrder === undefined ? [] : [{ article, order: article.featuredOrder }])
      .sort((a, b) => a.order - b.order)
      .slice(0, 5)
      .map(({ article }) => ({ ...articleSource(article), version: knowledge.version }))
    if (!articles.length) return () => answer('可以先[浏览全部文章](/posts/)，也可以告诉我你想学什么。')
    return () => answer('可以从 Jay 精选的这几篇读起。你也可以告诉我感兴趣的主题，我再帮你找。', {
      toolName: 'recommendArticles', input: { query: '精选文章' }, output: { articles },
    })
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
  if (/解释|怎么做|如何实现|原理|为什么|区别|对比|分析|总结|讲讲|并且|不要|不用|别给|别打开|不想/.test(text)) return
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
  const term = exact?.title ?? requestedTopic(query)
  if (term && (exact || !/介绍|分析|并|[，,、]/.test(term))) return (report?: ReportTrace) => {
    const alias = !exact && knowledge.articles.find(item => item.aliases?.some(name => searchKey(name) === searchKey(term)))
    const articles = alias
      ? fixedSources(report, { ...articleSource(alias), version: knowledge.version })
      : recommendations(knowledge, term, enhanced, report)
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
  const matches = catalogSources(knowledge, term, enhanced)
  if (!matches.length) return lookup(knowledge, term, report, false, enhanced)
  // A topic can also have related passages. Only extend the list if both searches agree on the lead page.
  if (enhanced && matches.length < sourceLimit) {
    const related = retrieve(knowledge, term)
    if (related[0]?.path === matches[0]?.path) {
      matches.push(...related.filter(item => !matches.some(hit => hit.path === item.path)).slice(0, sourceLimit - matches.length))
    }
  }
  report?.({ stage: 'search', method: 'list', duration: Math.round(performance.now() - start), paths: matches.map(s => s.path) })
  return matches.map(source => ({ ...source, version: knowledge.version }))
}
