import { normalizeRoute } from '../lib/pageRoutes.ts'

export interface Article {
  path: string
  title: string
  description: string
  status: 'published' | 'planned' | 'reserved'
  reason?: string
  headingOffset?: number
  partTitle?: string
}

export interface Category {
  id: string
  path: string
  label: string
  section: 'blog' | 'english'
  navigation: boolean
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
        "path": "/posts/js_core/type",
        "title": "值与类型",
        "description": "购物车里有 1 件商品，点加号却变成了 11 件。从输入框的值讲到类型转换、相等比较和对象复制。",
        "status": "published"
      },
      {
        "path": "/posts/js_core/scope",
        "title": "作用域",
        "description": "全店九折，会员八折。跟着同一个 discount 找出函数实际用的折扣，再试试 var、let 和 const。",
        "status": "published"
      },
      {
        "path": "/posts/js_core/closure",
        "title": "闭包",
        "description": "两篇文章各有一个点赞按钮。创建计数器的函数已经执行完了，点赞数怎么还在？",
        "status": "published"
      },
      {
        "path": "/posts/js_core/this",
        "title": "this",
        "description": "同一个点赞函数，换一种调用方式，更新的可能就是另一篇文章。试试 call、bind 和箭头函数。",
        "status": "published"
      },
      {
        "path": "/posts/js_core/prototype",
        "title": "原型",
        "description": "两篇文章可以共用点赞方法，为什么不能共用评论数组？沿着原型链找一遍就明白了。",
        "status": "published"
      },
      {
        "path": "/posts/js_core/promise",
        "title": "Promise",
        "description": "加载文章再找作者，少写一个 return 会怎样？逐步观察 Promise 的结果、错误传递和并发请求。",
        "status": "published"
      },
      {
        "path": "/posts/js_core/event_loop",
        "title": "Event Loop",
        "description": "搜索时明明改了两次 DOM，为什么只看到「完成」？用浏览器推演事件循环，观察微任务和绘制时机。",
        "status": "published"
      },
      {
        "path": "/posts/js_core/execution_context",
        "title": "执行上下文",
        "description": "执行上下文与调用栈",
        "status": "reserved",
        "reason": "历史空白占位：执行上下文尚未发布，保留已有 URL"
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
        "path": "/posts/design_patterns/strategy",
        "title": "策略模式",
        "description": "普通配送满百包邮，加急按重量收费。结账时，怎么选出这一单该用的运费算法？",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/factory",
        "title": "工厂模式",
        "description": "保存文章、修改资料、上传头像都要弹提示。页面只提供结果和文案，颜色、图标和关闭方式由谁来定？",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/singleton",
        "title": "单例模式",
        "description": "登录、收藏、评论都能打开登录框。关掉再打开，怎么知道用的还是刚才那一个？",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/observer",
        "title": "发布-订阅模式",
        "description": "小明取关以后，谁来把他从通知名单里删掉？从 UP 主发视频说起，聊聊发布订阅和观察者的区别。",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/iterator",
        "title": "迭代器模式",
        "description": "订单 A、B 在第一页，C 在第二页。跟着四次 next()，看看 for...of 怎么知道还有没有下一条。",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/adapter",
        "title": "适配器模式",
        "description": "一只 29.9 元的杯子，换个接口怎么就成了 2990 元？让商品页和购物车继续用原来的字段和单位。",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/decorator",
        "title": "装饰器模式",
        "description": "奶茶加珍珠、加椰果，还想再加一份珍珠。每种搭配都要在菜单上单独定价吗？",
        "status": "published"
      },
      {
        "path": "/posts/design_patterns/proxy",
        "title": "代理模式",
        "description": "商品页刚查过杯子，购物车还要再查一次吗？用同一个查询函数比较缓存代理和日志装饰器。",
        "status": "published"
      }
    ]
  },
  {
    "id": "algorithm",
    "path": "/posts/algorithm",
    "label": "算法",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/algorithm/algorithm_analysis",
        "partTitle": "一 · 代码为什么会慢？",
        "title": "算法分析基础 · 写出来的代码为什么越来越慢？",
        "description": "给订单补上商品名。只查一次和连查十批，值得先建一张表吗？",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/frequency_count",
        "title": "一行代码到底执行了多少次？",
        "description": "拆开 map 和 find，用频率计数法算出一万条数据去重要比多少次。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/asymptotic_notation",
        "title": "O(n) 到底是什么意思？",
        "description": "数据变成原来的十倍，遍历两次和嵌套查找各要多做多少事？从这里读懂渐近记号。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/hash",
        "title": "Map 与 Set 为什么这么好用？",
        "description": "两页订单都有 A02。怎样只留一行，又能看到刚更新的发货状态？",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/array",
        "partTitle": "二 · 数组里的规律",
        "title": "数组去重为什么要用两个下标？",
        "description": "边读边写，看看快慢指针为什么不会盖掉还没读到的数，再试试从两头找。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/sliding_window",
        "title": "滑动窗口，为什么不用从头再算？",
        "description": "从连续三天的销售额，到一段没有重复字符的字符串。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/binary_search",
        "title": "二分查找",
        "description": "猜数字时一次排除一半。价格有重复，怎样找全 100 到 200 元的商品？",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_base",
        "partTitle": "三 · 数据怎么存，先取哪一个？",
        "title": "撤销和重做是怎么实现的？",
        "description": "连续撤销两笔，先恢复哪一笔？用画板认识栈和队列。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_practice",
        "title": "20 个文件，怎么同时只上传 3 个？",
        "description": "从任务队列领取文件，让先完成的人接着上传，失败也能按原顺序返回结果。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/chain",
        "title": "有了数组，为什么还需要链表？",
        "description": "在双向链表中挪动一个节点，再用 Map 找到它，实现 LRU 缓存。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_advanced",
        "title": "下一次升温要等几天？",
        "description": "一天的气温能回答好几天的问题。跟着还在等升温的日期推导单调栈。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/monotonic_queue",
        "title": "窗口里的最大值怎么找？",
        "description": "有些数字还没离开窗口就可以删掉。看看单调队列为什么敢这么做。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/recursion",
        "partTitle": "四 · 从递归到树",
        "title": "递归，自己调用自己怎么就算出来了？",
        "description": "统计公司人数，看看函数在哪儿停下，又怎样一层层把结果送回来。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree",
        "title": "一棵树，应该从哪里开始遍历？",
        "description": "同一棵 DOM 树，换用栈和队列，比较深度优先和广度优先。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree_binary",
        "title": "二叉搜索树每次都能排除一半吗？",
        "description": "同样七个数，换个插入顺序，查找可能要走七层，也可能只走三层。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/heap",
        "title": "堆与堆排序 · 找前三名为什么用小顶堆？",
        "description": "从三份成绩推导上浮和下沉，再用优先队列选出最热门的十个搜索词。",
        "status": "published"
      }
    ]
  },
  {
    "id": "linear_algebra",
    "path": "/posts/linear_algebra",
    "label": "线性代数",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/linear_algebra/introduction",
        "title": "几何直觉的重要性",
        "description": "理解线性代数的几何视角与数值视角",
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
        "path": "/posts/vue/design_thinking",
        "title": "Vue的设计思路",
        "description": "从计数器出发，看 Vue 的三件工作：响应式盯数据、编译器翻模板、渲染器建页面。",
        "status": "published"
      },
      {
        "path": "/posts/vue/reactive",
        "title": "响应式系统",
        "description": "从手动通知到自动收集，拆 Vue2 defineProperty 与 Vue3 Proxy 两种拦法的差别。",
        "status": "published"
      },
      {
        "path": "/posts/vue/compiler",
        "title": "编译器",
        "description": "用同一个模板走完解析、转换、生成三步，看编译期优化省在哪里。",
        "status": "published"
      },
      {
        "path": "/posts/vue/runtime",
        "title": "运行时",
        "description": "从 VNode 到挂载、diff 与 key，看描述对象怎样变成真实页面。",
        "status": "published"
      },
      {
        "path": "/posts/vue/component",
        "title": "组件化",
        "description": "按职责拆界面，props 向下事件向上，组合式函数拆逻辑。",
        "status": "published"
      },
      {
        "path": "/posts/vue/ssr",
        "title": "服务端渲染",
        "description": "服务端拼 HTML、客户端 hydration 接管，以及 mismatch 与代价取舍。",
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
        "title": "渲染流程",
        "description": "浏览器渲染的流程和机制",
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
      title: '英语语法的底层逻辑',
      description: '跟着阿橘和一条消失的鱼，动手拆开长句。看动词怎样搭起骨架，修饰和从句怎样加进来，再用同一件事读懂时态和主被动。',
      status: 'published',
    }],
  }
]

export const sections = [
  { id: 'blog', label: '技术文章', defaultCategory: 'js_core' },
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
  '/': { title: 'Jay Zou', description: 'Jay Zou 的前端、算法与英语学习笔记。和 AI 向导阿橘一起找文章、试交互实验、探索网站实现。' },
  '/posts': { title: '文章', description: '前端、算法与计算机基础学习笔记' },
  '/projects': { title: '项目 · Jay Zou', description: 'Jay Zou 的 AI 应用、开发工具和前端开源库，附在线体验、GitHub 源码与 npm 发布入口。' },
  '/skills': { title: '技能图谱 · Jay Zou', description: '探索 Jay Zou 的前端、后端、AI 与算法实践，沿图谱打开对应的博客专题。' },
}

export function getPageMetadata(pathname: string) {
  const route = normalizeRoute(pathname)
  const canonical = new URL(route === '/' ? '/' : `${route}/`, siteMetadata.url).href
  const article = getArticle(pathname)
  if (article) return { title: `${article.title} · ${siteMetadata.name}`, description: article.description, noindex: article.status !== 'published', canonical }
  const category = categories.find(item => normalizeRoute(item.path) === normalizeRoute(pathname))
  if (category) return { title: `${category.label} · ${siteMetadata.name}`, description: `${category.label}学习笔记与文章目录`, noindex: false, canonical }
  const page = standalonePages[normalizeRoute(pathname)] || standalonePages['/']
  return { ...page, noindex: false, canonical }
}
