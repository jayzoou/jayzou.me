import { siteQuestion, siteTopic, type SiteId, type SiteInput, type SiteResult } from '../ai/siteTool.js'
import { features, type FeatureId } from './features.js'
import { lessons, type LessonId } from './guide.js'

// Public descriptions only. Targets identify existing surfaces, never commands or import URLs.
export type { SiteId }
export type SiteTarget =
  | { kind: 'knowledge' }
  | { kind: 'feature'; feature: FeatureId }
  | { kind: 'trace'; view: 'stream' | 'rag' | 'agent' }
  | { kind: 'article' }
interface SiteEntry {
  title: string
  question: string
  terms: readonly string[]
  explanation: string
  tryIt: string
  files: readonly string[]
  target: SiteTarget
  related: readonly SiteId[]
  lessons: readonly LessonId[]
}

function experiment(id: FeatureId, terms: string[], steps: LessonId[], related: SiteId[]): SiteEntry {
  const feature = features.find(item => item.id === id)
  if (!feature) throw new Error('Unknown feature: ' + id)
  return {
    title: feature.title, question: feature.question, explanation: feature.guide + feature.note,
    tryIt: feature.hint, files: [feature.source.file], terms, lessons: steps, related,
    target: { kind: 'feature', feature: id },
  }
}

export const articleFiles = {
  标题锚点: 'scripts/rehype-headings.ts',
  章节标题: 'src/component/HeadingAnchor.tsx',
  编译记录: 'scripts/article-trace.ts',
  代码复制: 'src/component/CodeBlock.tsx',
  目录生成: 'src/component/ArticleHeadings.tsx',
  静态渲染: 'src/main.tsx',
  页面信息: 'scripts/build-site.mjs',
  接管实验: 'src/component/explore/ArticleHandoff.tsx',
} as const

export const site: Record<SiteId, SiteEntry> = {
  overview: {
    title: '站点架构', question: siteQuestion, terms: ['架构', '技术栈', '源码', '源代码'],
    explanation: 'React 和 TypeScript 构建交互，Vite 与 sidepages 预生成静态页。文章用 MDX，样式由 CSS 和 UnoCSS 组成。Hono API 通过 AI SDK 连接百炼。',
    tryIt: '打开「拆开看看」，从交互小猫开始，或选择智能导览。',
    files: ['src/main.tsx', 'scripts/build-site.mjs', 'vite.config.ts', 'server/src/app.ts'], target: { kind: 'knowledge' },
    related: ['interactive-cat', 'stream', 'skill-connections', 'navigation', 'article', 'input'], lessons: [],
  },
  'interactive-cat': experiment('interactive-cat', ['猫', '瞳孔', '盯着我'], ['eyes', 'reverse'], ['skill-connections']),
  'skill-connections': experiment('skill-connections', ['技能图谱', '技能树', '技能连线', '贝塞尔'], ['curve', 'bend'], ['interactive-cat']),
  input: {
    title: '助手输入框', question: '这个输入框是怎么写的？', terms: ['输入框', '对话框', '聊天框'],
    explanation: 'React 控制 textarea。手机回车换行、点箭头发送，电脑 Enter 发送、Shift + Enter 换行。输入法组字时不会提交。',
    tryIt: '在「问阿橘」输入两行文字，发送后从导航栏打开「拆开看看」中的「AI 助手」。',
    files: ['src/component/chat/ChatWorkspace.tsx', 'src/lib/ai/chatSession.ts'], target: { kind: 'knowledge' },
    related: ['stream'], lessons: [],
  },
  stream: {
    title: 'AI 助手', question: 'AI 的回答为什么会逐字出现？', terms: ['逐字', '流式', 'sse', '打字机', 'ai 助手'],
    explanation: 'Hono 将 AI SDK 消息事件通过 SSE 发给浏览器。文本增量逐段追加，网络分块与字符、模型 token 并非一一对应。',
    tryIt: '在助手最新回复旁点「拆开这条回复」，再放慢回看。比较收到的文字片段和正文更新次数。',
    files: ['server/src/stream.ts', 'src/lib/ai/client.ts', 'src/component/explore/ReplyJourney.tsx'],
    target: { kind: 'trace', view: 'stream' }, related: ['rag', 'agent'], lessons: ['stream'],
  },
  rag: {
    title: '知识检索', question: '助手怎么找到文章？', terms: ['rag', '知识检索', '知识库', '找到文章', '检索文章'],
    explanation: '对话中用关键词给文章标题、描述、章节标题和正文加权评分，明确查找时直接展示原文，需要讲解时把来源交给模型。没有使用向量数据库。',
    tryIt: '在「AI 助手」的检索实验调整阈值，观察入选文章变化。推演不改变服务端检索。',
    files: ['server/src/knowledge.ts', 'server/src/chatTrace.ts'],
    target: { kind: 'trace', view: 'rag' }, related: ['stream', 'article'], lessons: ['retrieval'],
  },
  agent: {
    title: '工具调用', question: '助手怎样调用工具？', terms: ['工具调用', '调用工具', 'agent', '函数调用'],
    explanation: '模型从服务端声明的工具中选择，参数经校验后才可使用。实验调整只返回提案，需要读者确认才修改本地副本。',
    tryIt: '在「AI 助手」查看工具参数与结果，或在本地推演失败分支。',
    files: ['server/src/llm.ts', 'shared/explore/proposal.ts'],
    target: { kind: 'trace', view: 'agent' }, related: ['stream', 'interactive-cat'], lessons: ['guard'],
  },
  article: {
    title: '文章生成', question: '一篇文章如何变成静态页面？', terms: ['mdx', 'shiki', '代码高亮', '目录生成', '文章生成', '本文如何生成', '静态页面'],
    explanation: '构建时编译 MDX、生成标题锚点并用 Shiki 高亮代码。静态渲染生成 HTML，浏览器接管交互，目录读取文章标题。',
    tryIt: '点「本文如何生成」，跟着一个标题从原稿走到浏览器，再亲手给标题副本接上 React。',
    files: Object.values(articleFiles), target: { kind: 'article' }, related: ['navigation', 'rag'], lessons: [],
  },
  navigation: {
    title: '站内导航', question: '为什么切换文章时页面没有刷新？', terms: ['切换文章', '没有刷新', '不刷新', '路由', '无刷新', '按需加载'],
    explanation: '直接访问先读静态 HTML，浏览器加载当前页并接管交互。React Router 处理站内 Link，按需导入目标页面模块并复用 Layout。',
    tryIt: '打开网络面板，比较站内点击文章与直接刷新时的文档请求。',
    files: ['src/main.tsx', 'src/component/Layout.tsx'], target: { kind: 'knowledge' }, related: ['article'], lessons: [],
  },
}

export const siteIds = siteTopic.options
export function exploreSite(input: SiteInput): SiteResult {
  const entry = site[input.topic]
  const first = entry.related.slice(0, 4)
  // Expand one hop on a follow-up. Show previously unseen topics before the direct neighbours.
  const neighbours = new Set([...entry.related, ...entry.related.flatMap(id => site[id].related)])
  const extra = [...neighbours].filter(id => id !== input.topic && !first.includes(id))
  const related = input.action === 'related' ? [...extra, ...first].slice(0, 4) : first
  return {
    topic: input.topic, action: input.action,
    explanation: entry.explanation, related,
  }
}
export function getSiteEntry(id: string) {
  return Object.prototype.hasOwnProperty.call(site, id) ? site[id as SiteId] : undefined
}

export function readingTopics(ids: SiteId[]) {
  return ids.flatMap(id => site[id].lessons.flatMap(step => {
    const lesson = lessons[step]
    return 'topic' in lesson ? [lesson.topic] : []
  }))
}
