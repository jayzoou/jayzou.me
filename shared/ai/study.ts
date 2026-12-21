import { z } from 'zod'

// A plan contains public catalog IDs and choices only. It is never an instruction to run a tool.
const path = z.string().regex(/^\/posts\/[\w/-]+$/).max(256)
export const studySchema = z.object({
  target: path,
  topic: z.enum(['ssr', 'nextTick', 'frequency', 'growth']).optional(),
  minutes: z.int().min(1).max(60),
  level: z.enum(['beginner', 'familiar']),
  practice: z.boolean(),
  omit: z.array(path).max(10),
}).transform(plan => {
  // Stored reading plans may still point at either retired article.
  if (plan.target === '/posts/algorithm/frequency_count' || plan.target === '/posts/algorithm/asymptotic_notation') {
    const topic = plan.target.endsWith('/frequency_count') ? 'frequency' as const : 'growth' as const
    return { ...plan, target: '/posts/algorithm/algorithm_analysis', topic }
  }
  return plan
})
export type Study = z.infer<typeof studySchema>

// Edges describe how to transfer a concept. Titles, availability and category order come from the catalog.
type Edge = readonly [string, string, string]
export const bridges: readonly Edge[] = [
  ['js_core/type', 'js_core/scope', '先判断值是什么，再找变量从哪里取值。'],
  ['js_core/scope', 'js_core/closure', '沿着函数定义的位置找变量，就能解释计数为什么还在。'],
  ['js_core/closure', 'js_core/this', '同一份函数，看看它从哪里找变量，又从哪里得到 this。'],
  ['js_core/this', 'js_core/prototype', '分清调用者后，再找对象从哪里拿到共享方法。'],
  ['js_core/closure', 'js_core/promise', '让回调稍后执行，观察它能读到哪次请求的变量。'],
  ['js_core/promise', 'js_core/event_loop', '照片已经下载好了，看看 then 的回调还要等谁。'],
  ['js_core/event_loop', 'frontend/rendering', '把微任务结束的时刻和浏览器的绘制机会放到同一条时间线上。'],
  ['js_core/promise', 'algorithm/stack_practice', '用并发上传检验请求完成顺序和结果顺序的区别。'],
  ['js_core/event_loop', 'ai/llm-sse-streaming-chat', '把异步回调放进真实的逐段回复里。'],
  ['ai/why-ai-is-smart', 'ai/how-ai-learns', '上回给红凳子加了 8 分，这回亲手训练一扇猫门，看看它怎么学会认坐垫。'],
  ['ai/how-ai-learns', 'ai/how-attention-works', '沿着鱼和冰箱那两句话，从词块编号看到下一块的概率。'],
  ['ai/how-attention-works', 'ai/how-ai-follows-instructions', '下一块也可以是代码。拿一句店规考它，再看看谁把试账结果送回上文。'],
  ['ai/how-ai-follows-instructions', 'ai/agent-loop-guardrails-mcp', '把试账换成读代码，逐步核对模型提出的请求和实际执行的工具。'],
  ['ai/why-ai-is-smart', 'ai/rag-knowledge-base', '从缺失的交换记录出发，看怎样查到原始资料再回答。'],
  ['ai/llm-sse-streaming-chat', 'ai/llm-sse-to-ai-sdk', '对照手写的流解析器，看 SDK 接管了哪些步骤。'],
  ['ai/llm-sse-to-ai-sdk', 'ai/rag-knowledge-base', '从传递消息转到选取能支撑回答的原文。'],
  ['ai/rag-knowledge-base', 'ai/agent-loop-guardrails-mcp', '检索变成可重复调用的工具后，找出停止循环的条件。'],
  ['algorithm/divide-and-conquer', 'algorithm/greedy', '节目按开场时间排好了。想看最多场，第一张票该挑哪场？'],
  ['algorithm/greedy', 'algorithm/backtracking', '给每张票打分，看看最早散场的办法还管不管用。'],
  ['algorithm/backtracking', 'algorithm/dynamic-programming', '两条路都走到相声这一行，哪些结果可以共用？'],
  ['algorithm/stack_base', 'algorithm/stack_practice', '从打印队列换到三个上传位置，观察先开始的任务是否先结束。'],
  ['algorithm/stack_practice', 'algorithm/chain', '对比队列的先来先走和缓存的最近使用顺序。'],
  ['algorithm/stack_advanced', 'algorithm/monotonic_queue', '从等升温换到看最近三天的最大值，试试遇到相等的数时该留谁。'],
  ['algorithm/monotonic_queue', 'algorithm/heap', '从一个窗口的最高额换到所有成绩的前三名，看看最低入选分怎么变。'],
  ['algorithm/array', 'algorithm/binary_search', '从有序数组的两个下标，过渡到每轮缩小查找区间。'],
  ['algorithm/binary_search', 'algorithm/tree_binary', '对比有序数组和搜索树每次能排除多少候选。'],
  ['algorithm/recursion', 'algorithm/tree', '跟踪递归返回的位置，再手推一次深度优先遍历。'],
  ['algorithm/tree', 'algorithm/tree_binary', '在遍历上加上大小约束，试着按序读出节点。'],
  ['algorithm/array', 'algorithm/sliding_window', '把两个下标看成窗口，移一步时只更新进出的元素。'],
  ['algorithm/algorithm_analysis', 'algorithm/hash', '给订单建好商品索引后，再试试怎样保存同一编号的新状态。'],
  ['algorithm/hash', 'algorithm/array', '比较用 Set 去重和有序数组原地去重的空间开销。'],
  ['design_patterns/adapter', 'design_patterns/proxy', '用同一次商品查询区分格式转换和访问控制。'],
  ['design_patterns/proxy', 'design_patterns/decorator', '移动日志的位置，数一数命中缓存时的日志。'],
  ['design_patterns/strategy', 'design_patterns/decorator', '对比配送选一种和小料加多份。'],
  ['design_patterns/factory', 'design_patterns/singleton', '追踪两次打开时的实例编号。'],
  ['design_patterns/observer', 'vue', '比较手动订阅与读取属性时自动收集依赖。'],
  ['design_patterns/observer', 'design_patterns/iterator', '对比收到通知与主动读取下一条订单。'],
  ['vue', 'js_core/event_loop', '把 Vue 的批量更新放进微任务里，区分 DOM 更新和浏览器绘制。'],
  ['frontend/rendering', 'vue', '对比浏览器构建页面和服务端先送来 HTML 的首屏过程。'],
  ['frontend/click-to-screen', 'js_core/event_loop', '回到点击处理函数，找出 Vue 更新所在的微任务。'],
  ['frontend/click-to-screen', 'vue', '对照三次写入和一次组件更新，看看 Vue 合并了哪些工作。'],
  ['frontend/click-to-screen', 'frontend/rendering', '从更新后的 DOM 继续追踪浏览器怎样画出新数字。'],
  ['vue', 'frontend/react-for-vue', '给同一罐汽水连加三次，对照 Vue 的 ref 和 React 的状态快照。'],
  ['frontend/react-for-vue', 'ai/llm-sse-to-ai-sdk', '从聊天按钮和消息气泡，追到 useChat 接收的事件。'],
]

// Audited section anchors and a concrete self-check for each featured topic.
type Lesson = readonly [number, number, string]
export const tasks: Record<string, Lesson> = {
  'design_patterns': [0, 6, '给小店换接口，再组合查询流程。'],
  'design_patterns/adapter': [8, 8, '换供应商，让所有页面继续显示 29.90 元。'],
  'design_patterns/proxy': [9, 9, '查两次杯子，改价后清除缓存再查。'],
  'design_patterns/strategy': [10, 10, '增加同城配送，看看结账流程改了哪里。'],
  'design_patterns/decorator': [12, 12, '加两份珍珠和一份椰果，回放算价过程。'],
  'design_patterns/factory': [13, 13, '给所有失败提示加上关闭按钮。'],
  'design_patterns/singleton': [14, 14, '从不同入口打开登录框，对照实例编号。'],
  'design_patterns/observer': [11, 11, '取消销售统计订阅，看看谁收到下一单。'],
  'design_patterns/iterator': [15, 15, '每页放两条订单，看看什么时候会读第二页。'],
  'js_core/type': [1, 1, '给照片的备份点赞，看看原图的赞数是否变化。'],
  'js_core/scope': [2, 17, '把函数移进另一层，预测它读到哪个变量。'],
  'js_core/closure': [3, 9, '给阿橘点两次赞、芝麻点一次，解释两个计数为何独立。'],
  'js_core/this': [4, 19, '让两只猫念同一句台词，再看把方法交给按钮时谁是 this。'],
  'js_core/prototype': [5, 18, '看看两只猫怎样共用方法，为什么留言簿却要分开。'],
  'js_core/promise': [6, 16, '去掉回调里的 return，预测下一个 then 收到什么。'],
  'js_core/event_loop': [7, 8, '先写出输出顺序，再核对任务与微任务。'],
  'ai/why-ai-is-smart': [2, 4, '拿同一句话考第 2、10、14 轮的模型，看看名字和物品哪一个先写对。'],
  'ai/how-ai-learns': [3, 6, '先练一轮，看第一张图和整本练习册的变化。再换一本练习册，拿同一张蓝垫上的阿橘考它。'],
  'ai/how-attention-works': [1, 5, '从词块编号跟到最后的答案。只换鱼的 V，看看原句里没有虾，答案怎么变成了虾。'],
  'ai/how-ai-follows-instructions': [1, 6, '拿第 14 轮的程序试账。会员门槛改成 10 和 20，哪张小票能看出差别？'],
  'ai/llm-sse-streaming-chat': [2, 5, '追踪一段文字到达页面的过程，再找停止信号。'],
  'ai/llm-sse-to-ai-sdk': [3, 4, '数一数一次工具调用需要几次模型请求。'],
  'ai/rag-knowledge-base': [0, 4, '在增强实验中对比向量检索和混合检索，解释为什么按名次合并。'],
  'ai/agent-loop-guardrails-mcp': [1, 3, '比较工具超时和用户取消，再试试限制模型步数。'],
  'algorithm/divide-and-conquer': [1, 1, '把两份节目单合在一起，说说为什么只需要看每列的第一行。'],
  'algorithm/greedy': [2, 1, '把话剧换成魔术，看看哪一场也能看了。'],
  'algorithm/backtracking': [2, 2, '退掉话剧，确认有哪些票重新可以选了。'],
  'algorithm/dynamic-programming': [1, 3, '把民谣调到 6 分，看看相声那一行为什么也变了。'],
  'algorithm/algorithm_analysis': [1, 30, '给四条订单补上商品名，只换订单，比较次数会怎样变？'],
  'algorithm/hash': [1, 36, '切换 Set 和 Map，再让旧请求晚到，检查 A02 的状态。'],
  'algorithm/sliding_window': [1, 2, '移动五天的窗口，再试试怎样移除重复的字母。'],
  'algorithm/binary_search': [3, 4, '先找重复价格的左边界，再试一个空区间。'],
  'algorithm/array': [1, 3, '画出两个下标，每移动一次就说出排除了什么。'],
  'algorithm/tree_binary': [1, 2, '换个插入顺序，比较找到同一个值需要几步。'],
  'algorithm/recursion': [1, 4, '把前端组的人数报给上一级，再找出递归的停止条件。'],
  'algorithm/tree': [1, 3, '换两种走法读第三个节点，再找离根最近的错误。'],
  'algorithm/stack_base': [1, 3, '撤销两笔再重做，换到打印机看看哪一份应该先出来。'],
  'algorithm/stack_advanced': [1, 3, '让最后一天突然升温，再看看连续两天同温时该记下谁。'],
  'algorithm/monotonic_queue': [1, 2, '拖到第七天，试着分别从队首和队尾移除候选。'],
  'algorithm/heap': [1, 2, '换掉最低分，再让新的堆顶沿着较小的孩子下沉。'],
  'algorithm/chain': [1, 2, '比较两种淘汰顺序，再把 B 从双向链表中摘下并接到末尾。'],
  'algorithm/stack_practice': [1, 3, '让第二个上传先完成，检查结果放在哪一格。'],
  'english/grammar': [1, 6, '把阿橘吃鱼改成被动语态，看看时态有没有变。'],
  'frontend/rendering': [1, 8, '找出改动元素尺寸后需要重做的步骤。'],
  'frontend/click-to-screen': [1, 4, '让顾客看见「结算中」，比较数据、DOM 和画面。'],
  'frontend/react-for-vue': [1, 6, '修好流式回复丢字的问题，再试试等待和生成时的停止按钮。'],
  'vue': [2, 4, '读写同一属性，追踪依赖收集与通知。'],
}

// A merged article still has distinct entry points for explicit learning goals.
export function vueTopic(text: string): Study['topic'] {
  if (/静态页|sidepages|服务端渲染|ssr|hydration/i.test(text)) return 'ssr'
  if (/nexttick/i.test(text)) return 'nextTick'
}

export function lessonFor(slug: string, topic?: Study['topic']): Lesson | undefined {
  if (slug === 'algorithm/algorithm_analysis' && topic === 'frequency') return [30, 34, '数四条订单的比较次数，再试试数组去重。']
  if (slug === 'algorithm/algorithm_analysis' && topic === 'growth') return [31, 32, '把数据翻倍，对照线性和平方增长。']
  if (slug === 'vue' && topic === 'ssr') return [7, 7, '停用脚本，区分收到 HTML 和页面可以交互的时刻。']
  if (slug === 'vue' && topic === 'nextTick') return [5, 5, '同步连加三次，回看 nextTick 前后的 DOM 文字。']
  return tasks[slug]
}

export const terms: [RegExp, string][] = [
  [/(?<![\w-])react\b|\b(?:jsx|tsx|useState|useEffect|useRef|useMemo)\b/i, 'frontend/react-for-vue'],
  [/rag|检索|知识库/i, 'ai/rag-knowledge-base'], [/agent|智能体|mcp/i, 'ai/agent-loop-guardrails-mcp'],
  [/ai\s*sdk/i, 'ai/llm-sse-to-ai-sdk'], [/sse|流式|ai\s*工程|ai\s*应用/i, 'ai/llm-sse-streaming-chat'],
  [/学会写代码|写完代码|自己干活|代码生成|后训练|监督微调|指令微调|听指令|偏好学习|直接偏好优化|\b(?:sft|dpo|rlhf|instructgpt)\b/i, 'ai/how-ai-follows-instructions'],
  [/我先说了自己的看法|晚一点告诉 Codex|Codex 的判断|锚定效应|隐性迎合/i, 'ai/codex-independent-judgment'],
  [/一句话进入\s*AI|读到「它」|嵌入向量|注意力|因果掩码|\b(?:transformer|attention|qkv)\b|鱼和冰箱/i, 'ai/how-attention-works'],
  [/反向传播|损失函数|梯度下降|神经元|过拟合|猫门|自监督学习|没有人教它规则/, 'ai/how-ai-learns'],
  [/人工智能|语言模型|大模型|\bllm\b|机器学习|神经网络|深度学习|ai\s*为什么这么聪明|黑白棋/i, 'ai/why-ai-is-smart'],
  [/适配器|adapter/i, 'design_patterns/adapter'], [/代理模式|缓存代理/, 'design_patterns/proxy'],
  [/策略模式|配送策略/, 'design_patterns/strategy'], [/装饰器|装饰模式|decorator/i, 'design_patterns/decorator'],
  [/工厂模式|简单工厂/, 'design_patterns/factory'], [/单例|singleton/i, 'design_patterns/singleton'],
  [/观察者|发布.?订阅|pub.?sub/i, 'design_patterns/observer'], [/迭代器|iterator/i, 'design_patterns/iterator'],
  [/设计模式/, 'design_patterns'],
  [/作用域|scope/i, 'js_core/scope'], [/原型|prototype/i, 'js_core/prototype'], [/\bthis\b/i, 'js_core/this'], [/值与类型|类型转换/, 'js_core/type'],
  [/闭包|点赞|closure/i, 'js_core/closure'], [/事件循环|微任务|event\s*loop/i, 'js_core/event_loop'],
  [/二叉搜索树|二叉查找树|\bBST\b/i, 'algorithm/tree_binary'], [/遍历一棵树|两种遍历顺序|树的?遍历|深度优先|广度优先|\b[DB]FS\b/i, 'algorithm/tree'],
  [/单调栈|下一次升温/, 'algorithm/stack_advanced'], [/单调队列|窗口最大值/, 'algorithm/monotonic_queue'],
  [/堆排序|小顶堆|大顶堆|Top\s*K/i, 'algorithm/heap'],
  [/栈与队列|撤销和重做|先进先出|后进先出/, 'algorithm/stack_base'],
  [/并发队列|并发上传|上传队列/, 'algorithm/stack_practice'], [/链表|LRU/i, 'algorithm/chain'],
  [/一次点击后的三个时刻|一次点击.*画面|点击.*变成画面|结算中.*去哪/, 'frontend/click-to-screen'],
  [/promise|异步/i, 'js_core/promise'], [/二分|有序查找/, 'algorithm/binary_search'],
  [/静态页|sidepages|服务端渲染|ssr|hydration|vue|响应式|nexttick/i, 'vue'],
  [/Map\s*与\s*Set|哈希表/i, 'algorithm/hash'], [/递归/, 'algorithm/recursion'], [/双指针/, 'algorithm/array'], [/滑动窗口/, 'algorithm/sliding_window'],
  [/时间复杂度|空间复杂度|频率计数|渐近记号|算法分析|数据结构/, 'algorithm/algorithm_analysis'],
  [/动态规划|带权区间调度|\bDP\b/i, 'algorithm/dynamic-programming'],
  [/贪心|最早散场|活动选择/, 'algorithm/greedy'], [/回溯|剪枝/, 'algorithm/backtracking'],
  [/分治|归并排序|节目单|算法/, 'algorithm/divide-and-conquer'],
  [/英语|语法|被动|语态|时态|从句/, 'english/grammar'],
  [/浏览器的底层逻辑|浏览器渲染|渲染流程|重绘|回流|布局抖动|cssom|defer/i, 'frontend/rendering'],
  [/javascript|\bjs\b|前端/i, 'js_core/type'], [/\bai\b/i, 'ai/why-ai-is-smart'],
]
