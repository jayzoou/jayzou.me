import { jsChapters } from '../../shared/ai/chapters.ts'
import { normalizeRoute } from '../lib/pageRoutes.ts'

export interface Article {
  path: string
  title: string
  description: string
  searchTerms?: readonly string[]
  status: 'published' | 'planned' | 'reserved'
  reason?: string
  headingOffset?: number
  featured?: { order: number; summary: string }
  experiment?: {
    branch: 'find' | 'reuse' | 'order' | 'keep' | 'split'
    method: string
    condition: string
  }
}

export interface Category {
  id: string
  path: string
  label: string
  section: 'blog' | 'english'
  navigation: boolean
  page?: { title: string; description: string }
  articles: readonly Article[]
}

// Order here is the display order. Content, navigation and validation share this catalog.
export const categories: readonly Category[] = [
  {
    "id": "ai",
    "path": "/posts/ai",
    "label": "AI 应用开发",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/ai/llm-sse-streaming-chat",
        "title": "徒手实现 LLM 流式对话",
        "description": "在分层全景图里回放 DeepSeek 回复，拆开 SSE 字节流，试试停止、断流和重新生成。技术版可逐行阅读 Day 11 源码，向阿橘追问。",
        "status": "published"
      },
      {
        "path": "/posts/ai/llm-sse-to-ai-sdk",
        "title": "从徒手 SSE 到 Vercel AI SDK：LLM 工程化之路",
        "description": "沿着面试教练的全景图对照手写 SSE 与 AI SDK，运行题库查询、调整评分，模拟两个标签页同时保存。技术版可逐行阅读源码、向阿橘追问。",
        "status": "published"
      },
      {
        "path": "/posts/ai/rag-knowledge-base",
        "title": "RAG · 检索增强生成",
        "featured": { "order": 2, "summary": "看模型如何检索文档、找到证据。" },
        "description": "跟着全景流程图，看文档如何入库、模型如何检索资料并生成答案，再动手验证引用。技术版可逐行阅读 kb-qa 源码，随时向阿橘提问。",
        "status": "published"
      },
      {
        "path": "/posts/ai/agent-loop-guardrails-mcp",
        "title": "手写 AI Agent：工具循环、运行护栏与 MCP 实战",
        "description": "跟着 Agent 分析一个组件仓库。逐步回放模型和工具的对话，调整步数与预算，追踪 MCP 调用，核对报告里的每一条证据。",
        "status": "published"
      }
    ]
  },
  {
    "id": "js_core",
    "path": "/posts/js_core",
    "label": "JS 核心",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/js_core",
        "title": "简明JavaScript",
        "description": "只按了一次快门，相机却吐出了三张不同的照片。跟着阿橘和芝麻，从三行代码认识对象、函数和闭包，再找回一个点错的赞。",
        "searchTerms": ["JavaScript 的底层逻辑", "点赞", ...jsChapters.map(chapter => chapter.title)],
        "status": "published"
      },
      {
        "path": "/posts/js_core/execution_context",
        "title": "执行上下文",
        "description": "执行上下文与调用栈",
        "status": "reserved",
        "reason": "执行上下文已融入单页教程，保留历史空白 URL"
      },
      {
        "path": "/posts/js_core/event_loop copy",
        "title": "事件循环副本",
        "description": "事件循环的历史空白副本",
        "status": "reserved",
        "reason": "历史空白副本：保留此前静态构建生成的 URL"
      }
    ]
  },
  {
    "id": "design_patterns",
    "path": "/posts/design_patterns",
    "label": "设计模式",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/design_patterns",
        "title": "设计模式的底层逻辑",
        "description": "阿橘的小店又改需求了。从接口、运费、弹窗到订单，亲手试八种设计模式，再组合适配器、代理和装饰器。",
        "status": "published"
      }
    ]
  },
  {
    "id": "algorithm",
    "path": "/posts/algorithm",
    "label": "算法",
    "page": { "title": "算法实验室", "description": "从四条订单读懂算法，按问题探索查找、窗口、队列和树的交互实验。" },
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/algorithm/algorithm_analysis",
        "title": "算法的底层逻辑",
        "description": "四条订单为什么要比较十次？从频率计数到时间复杂度和渐近记号，动手用索引省掉重复查找。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/hash",
        "experiment": { "branch": "find", "method": "Map 与 Set", "condition": "订单号重复了，保留哪条发货状态？" },
        "title": "Map 与 Set 为什么这么好用？",
        "featured": { "order": 3, "summary": "两页都有订单 A02，该留哪条？" },
        "description": "两页订单都有 A02。怎样只留一行，又能看到刚更新的发货状态？",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/array",
        "experiment": { "branch": "reuse", "method": "双指针", "condition": "数组去重，能把新数字写回原位吗？" },
        "title": "数组去重为什么要用两个下标？",
        "description": "边读边写，看看快慢指针为什么不会盖掉还没读到的数，再试试从两头找。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/sliding_window",
        "experiment": { "branch": "reuse", "method": "滑动窗口", "condition": "最近三天的销售额，哪两天能直接沿用？" },
        "title": "滑动窗口，为什么不用从头再算？",
        "description": "拖动滑动窗口，比较连续三天的合计和最大值，再试最长无重复子串。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/binary_search",
        "experiment": { "branch": "find", "method": "二分查找", "condition": "价格排好序了，怎样圈出 100 到 200 元的商品？" },
        "title": "二分查找",
        "description": "猜数字时一次排除一半。价格有重复，怎样找全 100 到 200 元的商品？",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_base",
        "experiment": { "branch": "order", "method": "栈与队列", "condition": "撤销两笔画，重做时先恢复哪一笔？" },
        "title": "撤销和重做是怎么实现的？",
        "description": "在画板上撤销、重做，再切换打印顺序，对比栈的后进先出和队列的先进先出。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_practice",
        "experiment": { "branch": "order", "method": "并发队列", "condition": "20 个文件，怎样让空闲的上传位置马上补上？" },
        "title": "20 个文件，怎么同时只上传 3 个？",
        "description": "调节并发上限，比较分批上传和空位补齐。让第二份文件先失败，再按原顺序返回结果。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/chain",
        "experiment": { "branch": "order", "method": "链表与 LRU", "condition": "缓存满了，怎样淘汰最久没用的那一项？" },
        "title": "有了数组，为什么还需要链表？",
        "description": "同步对照 FIFO 和 LRU 缓存，用 Map 定位商品，在双向链表里摘下并移动节点。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_advanced",
        "experiment": { "branch": "keep", "method": "单调栈", "condition": "一次升温，能结束多少天的等待？" },
        "title": "下一次升温要等几天？",
        "description": "调节最后一天的气温，让单调栈逐个回答哪些天等到了升温，再比较两种找法。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/monotonic_queue",
        "experiment": { "branch": "keep", "method": "单调队列", "condition": "窗口在移动，哪些数已经不可能成为最大值？" },
        "title": "窗口里的最大值怎么找？",
        "description": "拖动销售额窗口，从队首移除过期日期，从队尾淘汰不再可能成为最大值的候选。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/recursion",
        "experiment": { "branch": "split", "method": "递归", "condition": "把部门人数交给下级去算，什么时候停？" },
        "title": "递归，自己调用自己怎么就算出来了？",
        "description": "点组织图，把人数一层层报回公司。改变小组人数，观察递归调用栈和停止条件。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree",
        "experiment": { "branch": "split", "method": "树遍历", "condition": "看一棵 DOM 树，先看下一层还是下一个兄弟？" },
        "title": "一棵树，应该从哪里开始遍历？",
        "description": "切换 DOM 树的遍历顺序，比较深度优先 DFS 和广度优先 BFS，找出最近的错误。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree_binary",
        "experiment": { "branch": "split", "method": "二叉搜索树", "condition": "换个插入顺序，为什么查找要走更多层？" },
        "title": "二叉搜索树每次都能排除一半吗？",
        "description": "用七个数字搭一棵二叉搜索树，换个插入顺序比较查找路径，再按中序遍历读出结果。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/heap",
        "experiment": { "branch": "keep", "method": "堆与 Top K", "condition": "只要前三名，还需要把所有人排一遍吗？" },
        "title": "堆与堆排序 · 找前三名为什么用小顶堆？",
        "description": "改变 K 和念分顺序，亲手让分数上浮、下沉，再用优先队列选出热门搜索词。",
        "status": "published"
      }
    ]
  },
  {
    "id": "vue",
    "path": "/posts/vue",
    "label": "Vue",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/vue",
        "title": "Vue 的底层逻辑",
        "description": "给阿橘的购物车加一罐汽水，跟着一次点击看懂响应式、模板编译、页面更新、组件和服务端渲染。",
        "status": "published"
      }
    ]
  },
  {
    "id": "frontend",
    "path": "/posts/frontend",
    "label": "前端开发",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/frontend/rendering",
        "title": "浏览器的底层逻辑",
        "description": "加了一罐汽水，结算按钮怎么跑了？透视购物车，沿全景图看懂从 DOM 到屏幕的渲染流程，再动手修好小店。",
        "status": "published"
      },
      {
        "path": "/posts/frontend/click-to-screen",
        "title": "一次点击是怎样变成画面的",
        "description": "把加一罐汽水的动作放慢，跟着 JavaScript、Vue 和浏览器，看清数据、DOM 与画面变化的三个时刻。",
        "status": "published"
      },
      {
        "path": "/posts/frontend/react-for-vue",
        "title": "会 Vue，怎么写 React？",
        "featured": { "order": 1, "summary": "从购物车到流式对话，动手改六段代码。" },
        "description": "从阿橘的购物车到 AI Agent 对话框。对照 Vue 和 React，动手修好丢字的回复，按 Vue 关键词速查写法和 React 生态。",
        "status": "published"
      },
      {
        "path": "/posts/frontend/performance",
        "title": "性能优化",
        "description": "提升前端性能的技巧和方法",
        "status": "planned"
      },
      {
        "path": "/posts/frontend/cache",
        "title": "缓存",
        "description": "前端缓存的策略与实现",
        "status": "planned"
      },
      {
        "path": "/posts/frontend/ssr",
        "title": "服务端渲染",
        "description": "服务端渲染的原理与实现",
        "status": "planned"
      },
      {
        "path": "/posts/frontend/lixian",
        "title": "离线",
        "description": "前端离线应用的实现与优化",
        "status": "planned"
      },
      {
        "path": "/posts/frontend/http",
        "title": "HTTP",
        "description": "HTTP 协议的原理与应用",
        "status": "planned"
      }
    ]
  },
  {
    id: 'english/grammar',
    path: '/posts/english/grammar',
    label: '英语学习',
    section: 'english',
    navigation: false,
    articles: [{
      path: '/posts/english/grammar',
      title: '英语语法的逻辑',
      description: '睡在沙发上的阿橘，怎么又吃了我的鱼？从一个 is 读懂长句，移动 that，回放监控看时态，换个角度说被动语态。最后，自己读懂一封邮件，回一句英语。',
      status: 'published',
    }],
  }
]

export const sections = [
  { id: 'blog', label: '技术文章', defaultCategory: 'ai' },
  { id: 'english', label: '英语学习', defaultCategory: 'english/grammar' },
] as const

export const articles = categories.flatMap(category => category.articles)
const articleByPath = new Map(categories.flatMap(category => category.articles
  .map(article => [normalizeRoute(article.path), { article, category }] as const)))

export function getArticleEntry(pathname: string) {
  return articleByPath.get(normalizeRoute(pathname))
}

export function getArticle(pathname: string): Article | undefined {
  return getArticleEntry(pathname)?.article
}

export function getCategory(id: string): Category {
  const category = categories.find(item => item.id === id)
  if (!category) throw new Error(`Unknown content category: ${id}`)
  return category
}

export const reservedPages = Object.fromEntries(articles
  .filter(article => article.status === 'reserved')
  .map(article => [`pages${article.path}.mdx`, article.reason || ''])
)

export const siteMetadata = { name: 'Jay Zou', url: 'https://jayzou.me', description: '个人学习笔记与交互演示' }
const standalonePages: Record<string, { title: string; description: string }> = {
  '/': { title: 'Jay Zou', description: 'Jay Zou 的前端、算法和 AI 学习笔记。读精选文章，动手做实验，或问阿橘。' },
  '/posts': { title: '全部文章 · Jay Zou', description: '浏览 Jay Zou 的前端开发、AI 应用、算法和英语学习笔记，按分类或关键词查找文章与交互实验。' },
  '/ask': { title: '问阿橘 · Jay Zou', description: '向 Jay 的数字助手阿橘提问，找文章、规划学习路线，或了解这个网站的实现。' },
  '/inside': { title: '这个博客是怎么做的？ · 本站幕后 · Jay Zou', description: '从技术全景看 MDX、React、SidePages 和 AssetTally 如何协作。跟着一篇文章从原稿走到网页，再看阿橘怎样检索原文、用千问讲解并流式回答。附 96 个问题和对应源码。' },
  '/projects': { title: '项目 · Jay Zou', description: 'Jay Zou 的前端与 AI 项目。查看 WebProbe 发布检查流程，体验句间的英文批注，了解 SidePages 如何为本站生成静态页。' },
  '/uses': { title: '在用 · Jay Zou', description: '我日常使用的 AI 工具、开发环境、开源项目和软件，以及 Codex 工作约定与 VS Code 配置。' },
  '/skills': { title: '技能图谱 · Jay Zou', description: '探索 Jay Zou 的前端、后端、AI 与算法实践，沿图谱打开对应的博客专题。' },
}

export function getPageMetadata(pathname: string) {
  const route = normalizeRoute(pathname)
  const canonical = new URL(route === '/' ? '/' : `${route}/`, siteMetadata.url).href
  const article = getArticle(pathname)
  if (article) return { title: `${article.title} · ${siteMetadata.name}`, description: article.description, noindex: article.status !== 'published', canonical }
  const category = categories.find(item => normalizeRoute(item.path) === normalizeRoute(pathname))
  if (category) return {
    title: `${category.page?.title ?? category.label} · ${siteMetadata.name}`,
    description: category.page?.description ?? `${category.label}学习笔记与文章目录`,
    noindex: false, canonical,
  }
  const page = standalonePages[normalizeRoute(pathname)] || standalonePages['/']
  return { ...page, noindex: false, canonical }
}
