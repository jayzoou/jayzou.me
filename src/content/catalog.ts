import { normalizeRoute } from '../lib/pageRoutes.ts'

export interface Article {
  path: string
  title: string
  description: string
  status: 'published' | 'planned' | 'reserved'
  reason?: string
  headingOffset?: number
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
        "description": "跟着一次真实 DeepSeek 对话，看回答如何逐段显示、如何带上前文，以及停止、断流和重新生成时怎样处理历史。",
        "status": "published"
      },
      {
        "path": "/posts/ai/llm-sse-to-ai-sdk",
        "title": "从徒手 SSE 到 Vercel AI SDK：LLM 工程化之路",
        "description": "以面试教练项目为例，看 streamText 与 useChat 怎样接管手写 SSE 的协议细节，工具调用、结构化输出和保存回执又怎样把对话带向工程化。",
        "status": "published"
      },
      {
        "path": "/posts/ai/rag-knowledge-base",
        "title": "从 0 搭一个 RAG 知识库：chunk 实验、混合检索与重排的真实数据",
        "description": "以本站 45 篇文章为语料，用冻结题集与四阶段快照评估 chunk 尺寸、混合检索与重排：每个改动报命中、名次与代价，没测的不写。",
        "status": "published"
      },
      {
        "path": "/posts/ai/agent-loop-guardrails-mcp",
        "title": "从受控两步到自主循环：Agent 护栏与 MCP server 实战",
        "description": "手写 Agent 循环拆开 SDK 黑盒：护栏三件套的触发记录、按调用组裁剪的 token 对照、证据不足时的部分交付，以及一个通过 Inspector 与干净目录验收的 MCP server。",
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
        "title": "算法分析基础",
        "description": "给订单查商品名，数一数扫描、建表和反复查找分别要做多少工作。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/frequency_count",
        "title": "频率计数法",
        "description": "给前端代码的循环数步数：顺序相加、嵌套相乘，认出数组方法里隐藏的循环。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/asymptotic_notation",
        "title": "渐近记号",
        "description": "O 到底承诺什么：增长形状、常见量级，和数据翻十倍时工作量翻几倍。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/hash",
        "title": "Map 与 Set",
        "description": "用重复返回的分页订单，比较跳过旧编号和更新同编号记录的效果。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/array",
        "title": "数组",
        "description": "从共享引用的原地去重出发，看快慢指针怎样分工，再延伸到对撞与滑动窗口。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/binary_search",
        "title": "二分查找",
        "description": "在有序商品中一步步找价格区间的左右边界，验证重复价格与空结果。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_base",
        "title": "栈与队列(基础篇)",
        "description": "从撤销重做看栈的后进先出，两个栈怎样让重做回来，再对比队列的排队规矩。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_advanced",
        "title": "栈与队列(进阶篇)",
        "description": "单调栈解下一个更大元素，单调队列解滑动窗口最大值，为什么是 O(n)。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/stack_practice",
        "title": "栈与队列(实战篇)",
        "description": "任务排队加并发上限：工人池怎样管住同时请求数，失败与结果归位怎么办。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/chain",
        "title": "链表",
        "description": "缓存逐出谁：从插入顺序到最近使用，链表管顺序、Map 管快查的 LRU 两件套。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree",
        "title": "树结构基础",
        "description": "DOM 就是一棵树：深度优先用栈、广度优先用队列，选路还是选层。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/tree_binary",
        "title": "二叉搜索树",
        "description": "左小右大让查找插入都快，有序插入会退化，平衡树来解决。",
        "status": "published"
      },
      {
        "path": "/posts/algorithm/heap",
        "title": "堆与堆排序",
        "description": "只保最值的完全二叉树：上浮下沉、Top-K 的小顶堆门槛、优先队列。",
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
    "id": "english/grammar",
    "path": "/posts/english/grammar",
    "label": "语法",
    "section": "english",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/english/grammar/introduction",
        "title": "花一周掌握“够用”的英语语法",
        "description": "爱情应该是“长跑”，而学语法不是",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/element",
        "title": "成分",
        "description": "主语、谓语、宾语、定语、状语、补语",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/part-of-speech",
        "title": "词性",
        "description": "名词、动词、形容词、副词等",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/noun-phrase",
        "title": "名词短语",
        "description": "英文里“名词”几乎从不单独出现",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/adjective",
        "title": "形容词",
        "description": "形容词修饰名词",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/adverb",
        "title": "副词",
        "description": "副词修饰动词、形容词或其他副词",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/basic-sentence-patterns",
        "title": "基本句型",
        "description": "五种基本句型结构",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/noun-clause",
        "title": "名词性从句",
        "description": "主语从句、宾语从句、表语从句、同位语从句",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/adj-clause",
        "title": "定语从句",
        "description": "形容词性从句",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/adv-clause",
        "title": "状语从句",
        "description": "副词性从句",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar/tenses",
        "title": "时态",
        "description": "英语十六种时态",
        "status": "published",
        "headingOffset": 1
      }
    ]
  },
  {
    "id": "english/grammar-theater",
    "path": "/posts/english/grammar-theater",
    "label": "语法剧场",
    "section": "english",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/english/grammar-theater/introduction",
        "title": "语法不用背：一条流水线看懂英语句子",
        "description": "语法剧场的四季学习地图。先找句子骨架，再组合从句，最后通过还原检查改写是否保留原意。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/five-patterns",
        "title": "五种基本句型：动词决定一切",
        "description": "交互剧场：点掉修饰语、判断句型，用换 be / 加 be 两招检验分辨宾语与补语。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/be-empty-verb",
        "title": "be 和分词：这是一种状态，还是一次动作？",
        "description": "从同一句话打开不同线索，结合语境区分形容词补语、进行结构与被动事件。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/noun-phrase-slots",
        "title": "名词短语的三个插槽",
        "description": "交互剧场：组装限定词、形容词位和名词，识别复合修饰语，检查代名词指向。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/modifier-position",
        "title": "修饰语的位置：靠近对象，只认一个对象",
        "description": "交互剧场：副词摆位实验看歧义产生与消失，空间介词的点线面体主观认定。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/comparative-restore",
        "title": "比较句法：还原两句，检验对称",
        "description": "交互剧场：还原滑杆把比较句拆回两个对称单句，识破 than / as 的关系词错觉与省略陷阱。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/tense-reference",
        "title": "同一次失败，为什么用不同的时态？",
        "description": "选择写故障复盘或状态更新，从不同证据出发，读懂过去简单式、现在完成式和过去完成式的时间参照点。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/participle-roles",
        "title": "分词在句子里做什么？",
        "description": "从检查项卡片和状态日志出发，找出分词修饰的名词，分清名词修饰、进行结构和结果状态。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/active-passive-voice",
        "title": "主动还是被动？先看读者追踪谁",
        "description": "用同一次构建写操作记录和交接说明，练习选择主语、交代执行者，并区分进行和完成的被动形式。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/modal-verbs",
        "title": "助动词的语气：这是规定，还是推断？",
        "description": "从操作手册和排查记录对照义务、许可与推测，读懂 must、mustn’t、don’t have to 和 must have done。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/conditional-mood",
        "title": "条件与反事实：还来得及，还是只能回想？",
        "description": "在发布前和发布后打开不同情境，练习开放条件、现在的遥远假设、过去反事实与混合条件。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/gerund-infinitive",
        "title": "动名词与不定式：是待办，还是回忆？",
        "description": "在重启提醒和交接回忆中对照 remember to do 与 remember doing，再用动词搭配和介词 to 校验写法。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/parallel-coordination",
        "title": "并列与对称：连接词两边各是什么？",
        "description": "修一份功能列表，再合并两条评审记录，练习并列项的范围、成对连接词与完整分句间的标点。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/subject-verb-agreement",
        "title": "主谓一致：动词跟着谁走？",
        "description": "从任务清单和时间限额找准主语，判断数量短语、of 修饰语以及 a number of 与 the number of 的动词形式。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/noun-clauses",
        "title": "名词性从句：把问题放进另一个句子",
        "description": "把原因问句和确认问句嵌入评审记录，练习间接疑问语序、that 内容从句以及 whether to do。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/adverb-clauses",
        "title": "状语从句：在说何时行动，还是在问何时？",
        "description": "对照发布安排和待确认的结束时间，理解 when 从句在句中的工作，再用原创例句分辨时间、条件、原因和让步。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/relative-clauses",
        "title": "关系从句：从句里少了谁？",
        "description": "在验证清单和评审记录中找回缺失的成分，理解关系词省略与逗号如何改变报告的指代范围。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/inversion",
        "title": "倒装：什么时候要把助动词移到前面？",
        "description": "对照日常问句与强调发布顺序的写法，练习 do 的位置、only after 的倒装和用常规语序表达同一事实。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/clause-reduction",
        "title": "一句话能省到什么程度？",
        "description": "对照两份归档记录，用执行者、时间、语态和逻辑关系检查改写。练习减化，也练习在必要时保留完整从句。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/reduced-relatives",
        "title": "关系从句减化：改短后还认得出是哪一份？",
        "description": "选择归档文件或查看待命进程，用双向步骤练习主动与被动分词修饰，核对先行词、范围和时间线索。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/reduced-noun-clauses",
        "title": "名词性从句减化：短句里谁来做？",
        "description": "对照自述和确认他人操作的两份记录，练习 having done、what to do，并检查减化后执行者有没有换人。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/reduced-adverb-clauses",
        "title": "状语从句减化：谁在做开头的动作？",
        "description": "对照相同和不同主语的测试记录，练习安全减化、修复悬荡修饰语，并保留 unless 等条件词。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-theater/release-rewrite",
        "title": "结业改写：把一段发布说明改清楚",
        "description": "选团队交接或读者公告，按已知事实改写一段发布说明，保存草稿并对照两种范文自查。",
        "status": "published"
      }
    ]
  },
  {
    "id": "english/grammar-essence",
    "path": "/posts/english/grammar-essence",
    "label": "语法精华",
    "section": "english",
    "navigation": true,
    "articles": [
      {
        "path": "/posts/english/grammar-essence/introduction",
        "title": "语法精华：一条主线读懂英语句子",
        "description": "词性/修饰 → 简单句 → 三大从句 → 从句简化。一周建立可推导的语法系统概念，还原法贯穿全程。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-essence/words-and-modifiers",
        "title": "词性与修饰关系：词有类，修饰有方向",
        "description": "四大词类、修饰两条规则、名词短语三插槽、形容词两个位置、副词位置两原则与介词短语。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-essence/simple-sentence",
        "title": "简单句：动词决定骨架",
        "description": "五种基本句型与换 be/加 be 检验，限定与非限定动词，be+分词三读法，最小时态与语态。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-essence/three-clauses",
        "title": "三大从句：把句子降级成词性",
        "description": "名词性、关系、副词从句的统一构造：连接词决定降级方向，缺口还原与同形判别。",
        "status": "published"
      },
      {
        "path": "/posts/english/grammar-essence/clause-reduction",
        "title": "从句简化：长句写短，短句还原检验",
        "description": "省略连接词与重复元素，分词减化三类从句，同主语规则与悬荡修饰语，还原检验四项。",
        "status": "published"
      }
    ]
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
  '/': { title: 'Jay Zou', description: '与 Jay 的数字助手对话，了解公开简历、查询博客正文与体验交互 Demo。' },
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
