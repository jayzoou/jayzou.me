import { getArticle, getArticleEntry, getSeries, type SeriesId } from './catalog.ts'
import { projectPath } from './projects.ts'
import { seriesPath } from '../lib/pageRoutes.ts'
import { skillDirections, type SkillDirection } from './skillDirections.ts'

type Resource = { label: string } & (
  | { article: string; anchor?: string }
  | { series: SeriesId }
  | { spot: string }
  | { item: string }
  | { project: string }
  | { demo: '/ask/#explore=reply-demo' }
)

export interface SkillTopic {
  id: string
  label: string
  description: string
  featured?: boolean
  resources: readonly [Resource, Resource, ...Resource[]]
  related: { id: string; reason: string }
}

function seriesResource(series: SeriesId) {
  return { series, label: getSeries(series).title }
}

export const skillTopics: Record<SkillDirection['id'], readonly SkillTopic[]> = {
  frontend: [
    {
      id: 'html', label: 'HTML', description: '给购物车加一罐汽水，页面上哪一个节点变了？',
      resources: [
        { article: '/posts/frontend/click-to-screen', anchor: 'heading-5', label: '拆开眼前的购物车' },
        { spot: 'inspector', label: '观察数量节点的变化' },
      ],
      related: { id: 'vue', reason: '谁把新数量写进了 DOM？' },
    },
    {
      id: 'css', label: 'CSS', description: '文章放进窄栏，目录和插图怎么排？',
      resources: [
        { spot: 'responsive', label: '收窄文章，看目录换位' },
        { spot: 'images', label: '取消图片占位，再加载插图' },
        { item: 'words', label: '英语句子里的词怎样换位' },
      ],
      related: { id: 'browser', reason: '布局变了，哪些地方要重画？' },
    },
    {
      id: 'javascript', label: 'JavaScript', featured: true, description: '给阿橘点的赞，怎么翻页就跑到了另一只猫身上？',
      resources: [
        { article: '/posts/js_core', label: '给阿橘换围巾，找回点错的赞' },
        { spot: 'components', label: '用闭包让两只猫各自计数' },
        { article: '/posts/js_core', anchor: 'heading-23', label: '把点赞留给点下按钮时的那只猫' },
      ],
      related: { id: 'react', reason: '同一个按钮连加三次会怎样？' },
    },
    {
      id: 'vue', label: 'Vue', description: '数量已经加一，为什么页面上还是原来的数？',
      resources: [
        { article: '/posts/vue', anchor: 'heading-8', label: '回放购物车的一次点击' },
        { spot: 'click', label: '对比 nextTick 前后的读数' },
      ],
      related: { id: 'browser', reason: 'DOM 已经更新，什么时候能看见？' },
    },
    {
      id: 'react', label: 'React', featured: true, description: '同一个按钮里连加三次，为什么只多了一罐？',
      resources: [
        { article: '/posts/frontend/react-for-vue', anchor: 'heading-1', label: '动手写一次加三罐' },
        { spot: 'editor', label: '改一行 TSX，再运行' },
        { article: '/posts/frontend/react-for-vue', anchor: 'heading-6', label: '读懂一个 Agent 对话框' },
      ],
      related: { id: 'sse', reason: '气泡里的文字怎样逐段传来？' },
    },
    {
      id: 'browser', label: '浏览器', featured: true, description: '服务器改了价，页面怎么还显示 12 元？',
      resources: [
        { article: '/posts/frontend/cache', label: '把缓存从第 59 秒拨到第 60 秒' },
        { article: '/posts/frontend/rendering', label: '看布局、绘制与合成' },
        { article: '/posts/frontend/click-to-screen', label: '慢放一次点击到画面的过程' },
      ],
      related: { id: 'web-performance', reason: '怎样让浏览器更早发现脚本？' },
    },
    {
      id: 'static-generation', label: '静态生成', description: 'React 还没接手，为什么文章已经能读了？',
      resources: [
        { spot: 'hydrate', label: '对照接管前后的网页' },
        { project: 'sidepages', label: 'SidePages 的本站迁移实测' },
        { spot: 'playwright', label: '检查页面上的按钮能不能点' },
      ],
      related: { id: 'web-performance', reason: '生成网页后还能提前请求什么？' },
    },
    {
      id: 'web-performance', label: '性能优化', description: '我在模拟手机上分别测首屏绘制和 React 接管。加了预加载，React 在两篇教程里更早接管，首屏绘制却没稳定变快。',
      resources: [
        { spot: 'preload', label: '开关预加载，对比请求顺序' },
        { project: 'assettally', label: 'AssetTally 的本站优化实测' },
        { project: 'webprobe', label: '用 WebProbe 核对发布基线' },
      ],
      related: { id: 'static-generation', reason: '预加载提示写进了哪份 HTML？' },
    },
  ],
  backend: [
    {
      id: 'sse', label: 'SSE', featured: true, description: '我把收到的字节先解码，再拼成完整事件。一个汉字可能分两次到，一次也可能收到几条消息。',
      resources: [
        { article: '/posts/ai/llm-sse-streaming-chat', anchor: 'stream-bytes', label: '把一个汉字拆成两次接收' },
        { spot: 'activity', label: '看首页怎样收到项目更新' },
        { spot: 'stream', label: '追踪阿橘的流式回复' },
      ],
      related: { id: 'rag', reason: '回复里引用的原文是怎么找到的？' },
    },
    {
      id: 'node', label: 'Node.js', featured: true, description: '一篇静态文章，怎样变成阿橘能查到的资料？',
      resources: [
        { spot: 'knowledge', label: '跟着文章进入知识库' },
        { item: 'cost', label: '看 SQLite 怎样记录模型用量' },
      ],
      related: { id: 'rag', reason: '有了资料，怎么找到相关段落？' },
    },
    {
      id: 'hono', label: 'Hono', description: '收到一条消息，服务端如何确认它符合约定？',
      resources: [
        { item: 'contracts', label: '看 Hono 路由和消息校验' },
        { spot: 'activity', label: '同一个接口怎样返回快照和推送' },
      ],
      related: { id: 'api-reliability', reason: '同一个请求来了两次怎么办？' },
    },
    {
      id: 'api-reliability', label: 'API 可靠性', featured: true, description: '网络慢时重复提交，怎样避免同一个请求执行两次？',
      resources: [
        { item: 'rate', label: '看限流与重复请求处理' },
        { article: '/posts/ai/llm-sse-to-ai-sdk', anchor: 'heading-6', label: '两个标签页同时保存，谁会覆盖谁？' },
        { item: 'cost', label: '一次模型调用怎样预留额度' },
      ],
      related: { id: 'hono', reason: '请求进入服务时先检查什么？' },
    },
  ],
  ai: [
    {
      id: 'model-basics', label: '模型原理', featured: true, description: '只给阿橘开的猫门，怎么换个坐垫就认错了？',
      resources: [
        { article: '/posts/ai/how-ai-learns', anchor: 'heading-3', label: '亲手训练一扇猫门' },
        seriesResource('how-ai-works'),
        { article: '/posts/ai/context-first-text', label: '模型推理时，前缀缓存省了多少等待？' },
      ],
      related: { id: 'agent-mcp', reason: '模型写出代码后，谁来执行？' },
    },
    {
      id: 'ai-apps', label: 'AI 应用开发', description: '一句提问怎样变成一条带原文出处的回复？',
      resources: [
        { demo: '/ask/#explore=reply-demo', label: '回放阿橘的一次回复' },
        seriesResource('ai-development'),
        { article: '/posts/ai/llm-sse-streaming-chat', label: '让回复在半路中断' },
      ],
      related: { id: 'react', reason: '消息怎样显示在对话框里？' },
    },
    {
      id: 'rag', label: 'RAG', featured: true, description: '我按最后送给模型的条数检查结果。有次重排把关键段落从第 1 推到第 4，只看前五条就发现不了。',
      resources: [
        { article: '/posts/ai/rag-knowledge-base', anchor: 'heading-4', label: '对比混合检索前后的排名' },
        { spot: 'bm25', label: '阿橘怎样从本站找到原文' },
        { article: '/posts/ai/full-context-or-retrieval', label: '对照发全文和只发五段的回答' },
      ],
      related: { id: 'agent-mcp', reason: '让助手自己决定何时查资料' },
    },
    {
      id: 'agent-mcp', label: 'Agent / MCP', featured: true, description: '我让模型选工具，程序限制步数。少给一步，最后四个文件还能读到吗？',
      resources: [
        { article: '/posts/ai/agent-loop-guardrails-mcp', anchor: 'lab-guard', label: '把步数上限从 2 改成 3' },
        { item: 'mcp', label: '看 MCP 工具回放的来源' },
        { article: '/posts/ai/research-agent-or-tools', anchor: 'heading-2', label: '调研台重启后怎样继续查下一页' },
      ],
      related: { id: 'ai-collaboration', reason: '怎样验收助手交付的结果？' },
    },
    {
      id: 'ai-collaboration', label: 'AI 协作', description: '我把猜测从 35% 改成 70%，Codex 两次都选 B，给专家意见的分量却变了。现在我会先留一份初答。',
      resources: [
        { article: '/posts/ai/codex-independent-judgment', label: '换一句猜测，对照 Codex 的判断' },
        { project: 'ai-frontend-workflow', label: '复查话题空间多出的 2 px' },
        { article: '/posts/ai/ai-fullstack-workflow', label: '在全栈工作流里提前写好验收条件' },
        { article: '/posts/ai/codex-order-lab', anchor: 'heading-9', label: '调换两次订单请求的返回顺序' },
        { spot: 'codex', label: '工作台怎样得知 Codex 在忙' },
      ],
      related: { id: 'agent-mcp', reason: '助手能执行哪些操作？' },
    },
  ],
  algorithm: [
    {
      id: 'algorithm-design', label: '算法设计', featured: true, description: '想看最多场，和想看最喜欢的几场，第一张票该怎么选？',
      resources: [
        { article: '/posts/algorithm', label: '六场演出怎么选？' },
        { article: '/posts/algorithm', anchor: 'heading-9', label: '把民谣改成 6 分，哪些结果会变？' },
      ],
      related: { id: 'data-structures', reason: '顺着一棵树找下去，先读哪一个节点？' },
    },
    {
      id: 'data-structures', label: '数据结构', description: '同一棵 DOM 树，先到子节点，还是先看同层？',
      resources: [
        { article: '/posts/algorithm/tree', label: '对照两种遍历方式' },
        { article: '/posts/frontend/click-to-screen', anchor: 'heading-5', label: '在购物车里定位数量节点' },
      ],
      related: { id: 'algorithm-design', reason: '逐条试一试，怎样避免漏掉一种选择？' },
    },
    {
      id: 'binary-search', label: '二分查找', featured: true, description: '筛选商品价格和高亮当前章节，都用到了查找边界的办法。',
      resources: [
        { article: '/posts/algorithm/binary_search', anchor: 'heading-4', label: '圈出 100 到 200 元的商品' },
        { spot: 'toc', label: '目录怎么知道我读到哪一节？' },
      ],
      related: { id: 'browser', reason: '图片加载后，标题为什么会下移？' },
    },
    {
      id: 'map-set', label: 'Map 与 Set', featured: true, description: '怎样记录一条回答引用过的证据编号，检查遗漏和重复？',
      resources: [
        { article: '/posts/ai/agent-loop-guardrails-mcp', anchor: 'heading-8', label: '用 Set 核对报告里的证据编号' },
        { article: '/posts/ai/rag-knowledge-base', label: '核对这一轮回答引用的原文' },
      ],
      related: { id: 'binary-search', reason: '有序数组还能帮你跳过哪些数？' },
    },
  ],
}

export function featuredSkills(id: SkillDirection['id']) {
  return skillTopics[id].filter(topic => topic.featured)
}

export function getSkillSelection(id: string | null): { direction?: SkillDirection; topic?: SkillTopic } {
  for (const direction of skillDirections) {
    if (direction.id === id) return { direction }
    const topic = skillTopics[direction.id].find(item => item.id === id)
    if (topic) return { direction, topic }
  }
  return {}
}

export function skillResource(resource: Resource) {
  if ('article' in resource) {
    const article = getArticle(resource.article)
    if (article?.status !== 'published') throw new Error('Unavailable skill article: ' + resource.article)
    return { kind: '原文实验', path: article.path + '/' + (resource.anchor ? '#' + resource.anchor : '') }
  }
  if ('series' in resource) {
    const series = getSeries(resource.series)
    const first = series.members[0]
    const category = first && getArticleEntry(first.path)?.category
    if (!category) throw new Error('Empty skill series: ' + series.id)
    return { kind: '系列', path: seriesPath(category.id, series.id), series }
  }
  if ('project' in resource) return { kind: '项目', path: projectPath(resource.project) }
  if ('spot' in resource) return { kind: '本站幕后', path: '/inside/?spot=' + resource.spot }
  if ('item' in resource) return { kind: '实现与源码', path: '/inside/?item=' + resource.item + '#parts' }
  return { kind: '站内体验', path: resource.demo }
}

// Guided lessons supply their own section anchors.
export function getSkillDestination(topic: SkillTopic) {
  const reading = topic.resources.find(resource => 'article' in resource)
  const article = reading && getArticle(reading.article)
  if (article?.status === 'published') return { path: article.path, label: article.title }
}

export function skillsForArticle(pathname: string) {
  const article = getArticle(pathname)
  if (article?.status !== 'published') return []
  return Object.values(skillTopics).flat().filter(topic => topic.resources.some(resource =>
    ('article' in resource && resource.article === article.path) ||
    ('series' in resource && resource.series === article.series?.id)))
}
