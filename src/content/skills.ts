import { getArticle, getCategory } from './catalog.ts'
import { skillDirections, type SkillDirection } from './skillDirections.ts'

type SkillReference = { category: string } | { article: string }

export interface SkillTopic {
  id: string
  label: string
  description: string
  reference?: SkillReference
}

export const skillTopics: Record<SkillDirection['id'], readonly SkillTopic[]> = {
  frontend: [
    { id: 'html', label: 'HTML', description: '用语义化标签组织页面结构，让内容在不同设备上都能阅读。' },
    { id: 'css', label: 'CSS', description: '用 CSS 实现响应式布局、界面状态与过渡动效。' },
    { id: 'javascript', label: 'JavaScript', description: '从作用域、闭包和原型，读到异步与事件循环。', reference: { article: '/posts/js_core' } },
    { id: 'vue', label: 'Vue', description: '从购物车的一次点击，看懂 Vue 怎样更新页面。', reference: { article: '/posts/vue' } },
    { id: 'react', label: 'React', description: '本站使用 React 构建静态页面、文章里的交互练习和对话界面。' },
    { id: 'browser', label: '浏览器', description: '从购物车的一次位移，理解布局、绘制与合成。', reference: { article: '/posts/frontend/rendering' } },
  ],
  backend: [
    { id: 'node', label: 'Node.js', description: '本站用 Node.js 运行 API，并在构建时导出文章知识快照。' },
    { id: 'hono', label: 'Hono', description: '本站用 Hono 组织对话、文章导读和练习点拨的接口。' },
    { id: 'sse', label: 'SSE', description: '实现流式回复，处理停止生成、断流和重试。', reference: { article: '/posts/ai/llm-sse-streaming-chat' } },
  ],
  ai: [
    { id: 'ai-apps', label: 'AI 应用开发', description: '从流式对话到 AI SDK、知识检索和 Agent 的工程实践。', reference: { category: 'ai' } },
    { id: 'rag', label: 'RAG', description: '用本站文章比较分块、混合检索与重排的效果。', reference: { article: '/posts/ai/rag-knowledge-base' } },
    { id: 'agent-mcp', label: 'Agent / MCP', description: '跟着实战观察 Agent 循环、护栏和 MCP server 如何配合。', reference: { article: '/posts/ai/agent-loop-guardrails-mcp' } },
  ],
  algorithm: [
    { id: 'data-structures', label: '算法与数据结构', description: '从复杂度分析出发，阅读数组、链表、树和查找等专题。', reference: { category: 'algorithm' } },
    { id: 'binary-search', label: '二分查找', description: '在有序数据中查找左右边界，并验证重复值和空区间。', reference: { article: '/posts/algorithm/binary_search' } },
    { id: 'map-set', label: 'Map 与 Set', description: '用分页订单比较两个集合在去重和更新上的用途。', reference: { article: '/posts/algorithm/hash' } },
  ],
}

export function getSkillSelection(id: string | null): { direction?: SkillDirection; topic?: SkillTopic } {
  for (const direction of skillDirections) {
    if (direction.id === id) return { direction }
    const topic = skillTopics[direction.id].find(item => item.id === id)
    if (topic) return { direction, topic }
  }
  return {}
}

export function getSkillDestination(topic: SkillTopic) {
  const reference = topic.reference
  if (!reference) return undefined
  if ('category' in reference) {
    const category = getCategory(reference.category)
    if (!category.articles.some(article => article.status === 'published')) return undefined
    return { path: category.path, label: category.label, action: '查看系列' }
  }
  const article = getArticle(reference.article)
  if (!article) throw new Error(`Unknown article for skill ${topic.id}: ${reference.article}`)
  if (article.status !== 'published') return undefined
  return { path: article.path, label: article.title, action: '阅读文章' }
}
