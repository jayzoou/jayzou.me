import { jsChapters } from '../../shared/ai/chapters.ts'
import { normalizeRoute } from '../lib/pageRoutes.ts'

export const seriesCatalog = {
  'how-ai-works': {
    title: 'AI 答对了，靠的是什么？',
    homeSummary: '小模型拿了满分，我又换了套考题。',
    description: '我训练了几个小模型。要看它们学到了什么，有时得挡住句子里的一个名字，有时得给它们写的代码多加一条测试。',
    searchTerms: ['AI 是怎么工作的？'],
    status: 'completed',
    featured: true,
    followUp: { id: 'ai-development', label: '开发实践' },
  },
  'ai-development': {
    title: '从流式对话到 AI Agent',
    homeSummary: '在流程图上追踪一条消息。',
    description: '回复才显示一行，应用可能已经调过几次工具。对照源码和日志，看看浏览器、服务器和模型之间传了些什么。',
    searchTerms: ['从零开始开发 AI 应用'],
    status: 'ongoing',
    featured: true,
  },
  'algorithm-ideas': {
    title: '六场演出里的四种算法思路',
    description: '节目卡按时间排好，最多能连看四场。可按我的喜好打分，只看三场反倒能多拿 3 分。把几种行程摆在一起，还能看出哪些账算重了。',
    searchTerms: ['算法是怎么想出来的？'],
    status: 'completed',
    featured: true,
  },
} as const

export type SeriesId = keyof typeof seriesCatalog

interface SeriesInfo {
  title: string
  homeSummary?: string
  searchTerms?: readonly string[]
  description: string
  status: 'completed' | 'ongoing'
  featured?: boolean
  followUp?: { id: SeriesId; label: string }
}

export interface Article {
  path: string
  title: string
  description: string
  series?: { id: SeriesId; topic: string }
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
  description: string
  page?: { title: string }
  supplement?: string
  articles: readonly Article[]
}

// Order here is the display order. Content, navigation and validation share this catalog.
export const categories: readonly Category[] = [
  {
    "id": "ai-basics",
    "path": "/posts/ai-basics",
    "label": "AI 通识",
    "description": "训练用的例子、对话的上文，甚至你提问时的一句猜测，都可能影响模型的回答。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/ai/why-ai-is-smart",
        "series": { "id": "how-ai-works", "topic": "预测" },
        "title": "语言模型靠预测下文，怎么还能推理？",
        "description": "预测下一个词块，有时从前文找个名字就够了。换成找电影票，我只给最后一个柜号打分，再用四步交换题检验小模型有没有用上第一步的信息。",
        "searchTerms": ["AI 为什么这么聪明？", "AI 是怎么学会的", "人工智能", "通识", "入门", "机器学习", "深度学习", "神经网络", "大语言模型", "LLM", "Transformer", "注意力", "预测下一个字", "泛化", "幻觉", "Othello-GPT"],
        "status": "published"
      },
      {
        "path": "/posts/ai/how-ai-learns",
        "series": { "id": "how-ai-works", "topic": "训练" },
        "title": "猫门认的是阿橘，还是坐垫？",
        "description": "我让两扇猫门用同一段程序学认猫，只改了练习册里两只猫的座位。练习题都拿了满分，再考 8 张新图，一扇认对 4 张，另一扇全对。",
        "searchTerms": ["没有人教它规则，它是怎么学会的？", "AI 是怎么学会的", "人工智能", "通识", "入门", "机器学习", "深度学习", "神经网络", "神经元", "激活函数", "权重", "偏置", "损失函数", "梯度下降", "反向传播", "过拟合", "泛化", "自监督学习", "阿橘"],
        "status": "published"
      },
      {
        "path": "/posts/ai/how-attention-works",
        "series": { "id": "how-ai-works", "topic": "注意力" },
        "title": "「鱼」在两层注意力里绕了个弯",
        "description": "「还活着」从「鱼」那里取信息时，我偷偷把「鱼」传出的值换成了「虾」的。第一层里「鱼」分到的注意力没变，下一层填出的答案却成了「虾」。",
        "searchTerms": ["两层注意力，怎样从一句话里找出「鱼」？", "一句话进入 AI 之后，发生了什么？", "通识", "入门", "人工智能", "大语言模型", "AI 读到「它」，知道说的是谁吗？", "分词", "token", "嵌入", "向量", "生成", "Transformer", "注意力机制", "自注意力", "因果掩码", "上下文", "代词指代", "QKV", "Query", "Key", "Value", "Softmax", "阿橘"],
        "status": "published"
      },
      {
        "path": "/posts/ai/how-ai-follows-instructions",
        "series": { "id": "how-ai-works", "topic": "编程" },
        "title": "AI 写完代码，谁来运行和改错？",
        "description": "模型写出试算请求，软件算好运费，把小票送回来。免运费门槛写成 10 元还是 20 元，原来的四项测试都能通过，得再挑一笔订单来验。",
        "searchTerms": ["AI 是怎么学会写代码，甚至自己干活的？", "通识", "人工智能", "大语言模型", "AI 是怎么学会听指令的？", "代码生成", "写程序", "工具调用", "智能体", "Agent", "测试", "指令微调", "监督微调", "指令遵循", "后训练", "预训练", "偏好学习", "直接偏好优化", "人类反馈", "SFT", "RLHF", "DPO", "InstructGPT"],
        "status": "published"
      },
      {
        "path": "/posts/ai/codex-independent-judgment",
        "title": "我试着晚一点告诉 Codex 我的猜测",
        "featured": { "order": 2, "summary": "两次都选 B，同一条证据的分量却变了。" },
        "description": "「3 天后必须上线」是期限，「我猜 3 天就够了」是估计。我拿六类题试了四种问法，发现答案即使没变，Codex 给同一条证据的权重也可能变。",
        "searchTerms": ["我先说了自己的看法，Codex 的判断会变吗？", "我先说了自己的看法，AI 还会独立判断吗？", "锚定效应", "隐性迎合", "预判", "决策", "AGENTS.md", "独立思考", "证据权重"],
        "status": "published"
      }
    ]
  },
  {
    "id": "ai",
    "path": "/posts/ai",
    "label": "AI 应用开发",
    "description": "可以从聊天窗口练手，也可以直接看面试教练、图书馆问答和代码仓库分析工具的实现。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/ai/llm-sse-streaming-chat",
        "series": { "id": "ai-development", "topic": "SSE" },
        "title": "徒手实现 LLM 流式对话",
        "description": "一个汉字可能分两批到达，一批字节也可能装着好几条 SSE 事件。用原生 JavaScript 拼出回复，断流时让半句话留在屏幕上，不带进下一轮对话。",
        "status": "published"
      },
      {
        "path": "/posts/ai/llm-sse-to-ai-sdk",
        "series": { "id": "ai-development", "topic": "SDK" },
        "title": "给面试教练接入 Vercel AI SDK",
        "description": "模型和页面都用 SSE，为什么 useChat 读不懂原样转发的回复？从消息转换讲到查题、评分，再用两个标签页试一次并发保存。",
        "searchTerms": ["从手写 SSE 到 Vercel AI SDK，面试教练改了什么？", "从徒手 SSE 到 Vercel AI SDK：LLM 工程化之路"],
        "status": "published"
      },
      {
        "path": "/posts/ai/rag-knowledge-base",
        "series": { "id": "ai-development", "topic": "RAG" },
        "title": "RAG · 检索增强生成",
        "description": "把图书馆指南切成片段，用向量检索找出开放时间。即使回答里的引用编号都能对上，也得翻回原文，看看模型报的究竟是周六还是周日的时间。",
        "status": "published"
      },
      {
        "path": "/posts/ai/agent-loop-guardrails-mcp",
        "series": { "id": "ai-development", "topic": "Agent" },
        "title": "手写 AI Agent：工具循环、运行护栏与 MCP 实战",
        "description": "工具只列出了部分文件，Agent 还能继续查吗？对照分析组件仓库时的调用记录，查清步数和预算限制了哪些操作，再核实报告里的数字。",
        "status": "published"
      }
    ]
  },
  {
    "id": "js_core",
    "path": "/posts/js_core",
    "label": "JavaScript",
    "description": "把函数交给按钮或定时器，等它执行时，还能读到哪些变量？",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/js_core",
        "title": "简明 JavaScript",
        "description": "用两只猫的相册认识 JavaScript 的对象、函数和闭包。点赞时发给服务器的是阿橘的编号，等回复到了，回调读到的「当前这只猫」却可能已经换成了芝麻。",
        "searchTerms": ["JS 核心", "简明JavaScript", "JavaScript 的底层逻辑", "点赞", ...jsChapters.map(chapter => chapter.title)],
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
    "description": "登录、收藏和下单共用一个登录框。新订单来了，后厨和库存各自收到通知。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/design_patterns",
        "title": "八种设计模式的选择与组合",
        "description": "换供货商要统一报价格式，换配送方式要重算运费。给同一个查价函数加上缓存和日志，光是交换这两层的位置，就能让第二次查询少记一笔。",
        "searchTerms": ["设计模式的底层逻辑", "适配器", "代理", "策略", "装饰器", "工厂", "单例", "发布订阅", "观察者", "迭代器"],
        "status": "published"
      }
    ]
  },
  {
    "id": "algorithm",
    "path": "/posts/algorithm",
    "label": "算法",
    "description": "挑演出、查订单、管缓存，换一种算法或数据结构，能省下哪些步骤，又要多存些什么？",
    "page": { "title": "算法实验室" },
    "supplement": "算法分析与数据结构",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/algorithm/divide-and-conquer",
        "title": "一张节目单的分与合",
        "description": "六张节目卡，每次挑最早开场的那张，要比 15 次。换个分治的办法，两摞各自排好再合并。这次归并排序只比了 11 次。",
        "series": { "id": "algorithm-ideas", "topic": "分治" },
        "searchTerms": ["一张乱序的节目单，怎么越拆越好排？", "算法入门", "merge sort", "divide and conquer"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/greedy",
        "title": "晚半小时入场，怎么反倒能多看一场？",
        "description": "换场不花时间时，把第一张票换成最早散场的那场，后面的票一张也不用退。照这个贪心策略选，能看最多场，总分却未必最高。",
        "series": { "id": "algorithm-ideas", "topic": "贪心" },
        "searchTerms": ["区间调度", "活动选择", "greedy"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/backtracking",
        "title": "放弃最想看的话剧，值吗？",
        "description": "选了话剧，就能跳过三场时间冲突的演出，这一步叫剪枝。回溯时要是忘了把这三场放回节目单，就会漏掉总分最高的行程。",
        "series": { "id": "algorithm-ideas", "topic": "回溯" },
        "searchTerms": ["枚举", "搜索", "backtracking"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/dynamic-programming",
        "title": "一张从后往前填的动态规划表",
        "description": "相声这一行填了 13 分，最好的排法却是不看相声。每一格都要比较看和不看的两种安排，记下从这一行往后最多还能拿几分。",
        "series": { "id": "algorithm-ideas", "topic": "动态规划" },
        "searchTerms": ["动态规划，到底该记住什么？", "带权区间调度", "DP", "状态转移", "dynamic programming"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/algorithm_analysis",
        "title": "从四条订单看时间复杂度",
        "description": "订单从四条加到八条，比较商品编号的次数可能从 10 次涨到 20 次，也可能涨到 36 次。把订单数和商品数分开算，再看什么时候值得用 Map 建索引。",
        "searchTerms": ["算法的底层逻辑", "算法分析", "频率计数", "渐近记号", "空间复杂度", "find"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/hash",
        "experiment": { "branch": "find", "method": "Map 与 Set", "condition": "订单号重复了，保留哪条发货状态？" },
        "title": "Map 与 Set，重复订单该留哪一条？",
        "description": "Set 记下见过的订单号，Map 还能按编号更新发货状态。碰上旧请求晚到，最后写入的那条记录未必最新。",
        "searchTerms": ["Map 与 Set 为什么这么好用？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/array",
        "experiment": { "branch": "reuse", "method": "双指针", "condition": "数组去重，能把新数字写回原位吗？" },
        "title": "用双指针给有序数组原地去重",
        "description": "一个指针往前读，另一个把新数字写回原数组。写到哪儿才不会盖住还没读到的数？再从两端出发，检查回文，或找出和为目标值的两个数。",
        "searchTerms": ["双指针怎样给有序数组去重？", "数组去重为什么要用两个下标？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/sliding_window",
        "experiment": { "branch": "reuse", "method": "滑动窗口", "condition": "最近三天的销售额，哪两天能直接沿用？" },
        "title": "滑动窗口里的加减法",
        "description": "算连续三天的销售总额，减去最早一天，再加上新的一天。找最长无重复子串时，右边只添一个字母，左边却可能要移走好几个。",
        "searchTerms": ["滑动窗口，为什么不用从头再算？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/binary_search",
        "experiment": { "branch": "find", "method": "二分查找", "condition": "价格排好序了，怎样圈出 100 到 200 元的商品？" },
        "title": "二分查找",
        "description": "好几件商品都卖 200 元，找到其中一件还不够。价格排好序后，找第一件不低于 100 元的，再找第一件超过 200 元的，就能圈出整个区间。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_base",
        "experiment": { "branch": "order", "method": "栈与队列", "condition": "撤销两笔画，重做时先恢复哪一笔？" },
        "title": "撤销和重做背后的两个栈",
        "description": "撤掉方块再画个三角，重做按钮就灰了。要是还留着重做栈里的方块，再点一次，画板就会多出一幅你从来没画过的画。",
        "searchTerms": ["撤销和重做是怎么实现的？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_practice",
        "experiment": { "branch": "order", "method": "并发队列", "condition": "20 个文件，怎样让空闲的上传位置马上补上？" },
        "title": "20 个文件，怎么同时只上传 3 个？",
        "featured": { "order": 3, "summary": "第二个文件传完，第四个就能接上。" },
        "description": "三个上传位置共用一个计数器，谁空出来谁就领下一个文件。第二个文件无论先传完还是中途失败，结果都要留在第二格。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/chain",
        "experiment": { "branch": "order", "method": "链表与 LRU", "condition": "缓存满了，怎样淘汰最久没用的那一项？" },
        "title": "用 Map 和双向链表实现 LRU 缓存",
        "description": "缓存满了，FIFO 先淘汰最早存入的商品，LRU 还要看最近谁被读过。用双向链表给商品换位置，后面哪怕还有一万项也不用挪。",
        "searchTerms": ["有了数组，为什么还需要链表？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_advanced",
        "experiment": { "branch": "keep", "method": "单调栈", "condition": "一次升温，能结束多少天的等待？" },
        "title": "下一次升温要等几天？",
        "description": "连着两天 22°，第三天升到 23°。气温相同的两天要分别记在单调栈里，这样一次升温就能算出两个不同的等待天数。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/monotonic_queue",
        "experiment": { "branch": "keep", "method": "单调队列", "condition": "窗口在移动，哪些数已经不可能成为最大值？" },
        "title": "用单调队列找滑动窗口的最大值",
        "description": "今天比昨天卖得多，还比昨天晚一天移出窗口。只求最近三天的最高销售额，就能从队尾划掉昨天。到了队首，要检查的则是日期有没有过期。",
        "searchTerms": ["窗口里的最大值怎么找？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/recursion",
        "experiment": { "branch": "split", "method": "递归", "condition": "把部门人数交给下级去算，什么时候停？" },
        "title": "顺着组织架构图看递归",
        "description": "公司、技术部和前端组都在运行同一个计数函数。下级还没报完人数时，调用栈替每一层记着自己的小计和接下来要问的部门。",
        "searchTerms": ["递归，自己调用自己怎么就算出来了？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree",
        "experiment": { "branch": "split", "method": "树遍历", "condition": "看一棵 DOM 树，先看下一层还是下一个兄弟？" },
        "title": "同一棵树，两种遍历顺序",
        "description": "网页里有两处报错。深度优先（DFS）和广度优先（BFS）都在第三步发现了错误，哪一种能保证先找到离根节点最近的那处？",
        "searchTerms": ["遍历一棵树，先看同层还是先看子节点？", "一棵树，应该从哪里开始遍历？"],
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree_binary",
        "experiment": { "branch": "split", "method": "二叉搜索树", "condition": "换个插入顺序，为什么查找要走更多层？" },
        "title": "二叉搜索树每次都能排除一半吗？",
        "description": "同样找 7，一棵树只看了 3 个数，另一棵却要看遍 7 个。换了插入顺序，两棵树长得大不一样，中序遍历读出的数却依然有序。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/heap",
        "experiment": { "branch": "keep", "method": "堆与 Top K", "condition": "只要前三名，还需要把所有人排一遍吗？" },
        "title": "找前三名，为什么用小顶堆？",
        "description": "手里已经有三份成绩，新分数只要先跟第三名比。小顶堆把这道门槛放在最上面。换成一张词频表，同样的优先队列也能选出热门搜索词。",
        "searchTerms": ["堆与堆排序 · 找前三名为什么用小顶堆？"],
        "status": "published"
      }
    ]
  },
  {
    "id": "vue",
    "path": "/posts/vue",
    "label": "Vue",
    "description": "在商品行点一下加号，子组件把这次点击告诉父组件，父组件再把新数量传回来。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/vue",
        "title": "Vue 是怎么更新页面的？",
        "description": "Vue 3 的响应式系统记下了小计对数量的依赖。一次点击里连加三罐，组件只排一次队。轮到模板编译出的渲染函数执行时，读到的已经是最后的数量。",
        "searchTerms": ["Vue 的底层逻辑", "computed", "虚拟 DOM", "SSR", "key"],
        "status": "published"
      }
    ]
  },
  {
    "id": "frontend",
    "path": "/posts/frontend",
    "label": "前端开发",
    "description": "写组件时，拿 Vue 和 React 对照着看。排查页面显示问题时，顺着浏览器的请求记录、缓存和绘制过程找原因。",
    "section": "blog",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/frontend/rendering",
        "title": "从 HTML 到像素，浏览器的渲染流程",
        "description": "同样把汽水往右挪 60 像素，改外边距会推走价签，用 transform 却不会。对照两次移动，分清浏览器在布局、绘制和合成时各做了什么。",
        "searchTerms": ["浏览器渲染网页时做了什么？", "浏览器的底层逻辑", "渲染流程", "回流", "重绘", "布局抖动", "defer", "async"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/click-to-screen",
        "title": "一次点击后的三个时刻",
        "featured": { "order": 1, "summary": "数据变了，按钮上的字也变了，屏幕呢？" },
        "description": "等 Vue 更新完 DOM，代码读到的按钮文字已经是「结算中」，顾客却可能只看见「完成」。即使等过 nextTick，浏览器也未必画过新的一帧。",
        "searchTerms": ["一次点击是怎样变成画面的"],
        "status": "published"
      },
      {
        "path": "/posts/frontend/react-for-vue",
        "title": "会 Vue，怎么写 React？",
        "description": "在客服对话框里把 v-model 换成受控输入，试试切换会话后怎样留住各自的草稿。再对照 Vue 的 watch，分清哪些代码需要写进 React 的 Effect。",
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
        "title": "浏览器缓存省掉了哪一步？",
        "description": "服务器日志里是 304，页面的 fetch 却读到 200。我在 Chrome 里做了三组对照，分别记录请求有没有发出去、响应正文从哪里来。",
        "searchTerms": ["浏览器缓存，究竟省掉了哪一步？"],
        "status": "published"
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
    label: '英语语法',
    description: '先找出谁做了什么，再看从句补充了什么，时态和语态又改变了哪层意思。',
    section: 'english',
    navigation: false,
    articles: [{
      path: '/posts/english/grammar',
      title: '把英语长句拆开读，再合起来写',
      description: '只挪动一个 that，「我知道猫吃了我的鱼」就变成了「我认识那只吃了我的鱼的猫」。分清从句的两种用法，再给朋友写一句话，说清明天哪班车改了时间。',
      searchTerms: ['英语学习', '英语长句怎么拆，又怎么写？', '英语语法的逻辑', '英语语法的底层逻辑', '定语从句', '时态', '被动语态'],
      status: 'published',
    }],
  }
]

export const sections = [
  { id: 'blog', label: '技术文章', defaultCategory: 'ai-basics' },
  { id: 'english', label: '英语语法', defaultCategory: 'english/grammar' },
] as const

export const articles = categories.flatMap(category => category.articles)

// Chapter numbers follow the published order in the catalog, even in filtered lists.
const chaptersBySeries = new Map<SeriesId, Article[]>()
for (const article of articles) {
  if (article.status !== 'published' || !article.series) continue
  const members = chaptersBySeries.get(article.series.id) ?? []
  members.push(article)
  chaptersBySeries.set(article.series.id, members)
}

export function getSeries(id: SeriesId) {
  const info: SeriesInfo = seriesCatalog[id]
  const members: readonly Article[] = chaptersBySeries.get(id) ?? []
  return { ...info, id, members, countLabel: (info.status === 'completed' ? '全' : '已更新') + ' ' + members.length + ' 篇' }
}

export function startsFeaturedSeries(article: Article) {
  const series = article.series && getSeries(article.series.id)
  return series?.featured && series.members[0] === article
}

export function featuredOrder(article: Article) {
  return startsFeaturedSeries(article) ? undefined : article.featured?.order
}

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
  '/activity': { title: '动态时间线 · Jay Zou', description: '按时间浏览 Jay Zou 的文章更新与 GitHub 公开项目动态，包括新仓库、代码推送和版本发布。' },
  '/': { title: 'Jay Zou', description: 'Jay Zou 的前端、算法和 AI 学习笔记。读精选文章，动手做实验，或问阿橘。' },
  '/posts': { title: '全部文章 · Jay Zou', description: '按分类、系列或关键词查找 Jay Zou 的文章和交互实验，主题涵盖 AI、前端开发、设计模式、算法与数据结构、英语语法。' },
  '/ask': { title: '问阿橘 · Jay Zou', description: '向 Jay 的数字助手阿橘提问，找文章、规划学习路线，或了解这个网站的实现。' },
  '/inside': { title: '这个博客是怎么做的？ · 本站幕后 · Jay Zou', description: '从技术全景看 MDX、React、SidePages 和 AssetTally 如何协作。跟着一篇文章从原稿走到网页，再看阿橘怎样检索原文、用千问讲解并流式回答。附 96 个问题和对应源码。' },
  '/projects': { title: '项目 · Jay Zou', description: 'Jay Zou 的前端与 AI 项目。查看 WebProbe 发布检查流程、AssetTally 在本站的优化实测，了解 SidePages 如何为本站生成静态页。' },
  '/uses': { title: '在用 · Jay Zou', description: '我日常使用的 AI 工具、开发环境、开源项目和软件，以及 Codex 工作约定与 VS Code 配置。' },
  '/skills': { title: '技能图谱 · Jay Zou', description: '探索 Jay Zou 的前端、后端、AI 与算法实践，动手做实验，查看项目和本站实现。' },
}

export function getPageMetadata(pathname: string) {
  const route = normalizeRoute(pathname)
  const canonical = new URL(route === '/' ? '/' : `${route}/`, siteMetadata.url).href
  const article = getArticle(pathname)
  if (article) return { title: `${article.title} · ${siteMetadata.name}`, description: article.description, noindex: article.status !== 'published', canonical }
  const category = categories.find(item => normalizeRoute(item.path) === normalizeRoute(pathname))
  if (category) return {
    title: `${category.page?.title ?? category.label} · ${siteMetadata.name}`,
    description: category.description,
    noindex: false, canonical,
  }
  const page = standalonePages[normalizeRoute(pathname)] || standalonePages['/']
  return { ...page, noindex: false, canonical }
}
