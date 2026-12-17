import { z } from 'zod'

// A plan contains public catalog IDs and choices only. It is never an instruction to run a tool.
const path = z.string().regex(/^\/posts\/[\w/-]+$/).max(256)
export const studySchema = z.object({
  target: path,
  minutes: z.int().min(1).max(60),
  level: z.enum(['beginner', 'familiar']),
  practice: z.boolean(),
  omit: z.array(path).max(10),
})
export type Study = z.infer<typeof studySchema>

// Edges describe how to transfer a concept. Titles, availability and category order come from the catalog.
type Edge = readonly [string, string, string]
export const bridges: readonly Edge[] = [
  ['js_core/type', 'js_core/scope', '先判断值是什么，再找变量从哪里取值。'],
  ['js_core/scope', 'js_core/closure', '沿着函数定义的位置找变量，就能解释计数为什么还在。'],
  ['js_core/closure', 'js_core/this', '同一个点赞按钮，对比闭包里的变量和调用时的 this。'],
  ['js_core/this', 'js_core/prototype', '分清调用者后，再找对象从哪里拿到共享方法。'],
  ['js_core/closure', 'js_core/promise', '让回调稍后执行，观察它能读到哪次请求的变量。'],
  ['js_core/promise', 'js_core/event_loop', '从 then 返回的值，追到回调执行的时机。'],
  ['js_core/event_loop', 'frontend/rendering', '把微任务结束的时刻和浏览器的绘制机会放到同一条时间线上。'],
  ['js_core/promise', 'algorithm/stack_practice', '用并发上传检验请求完成顺序和结果顺序的区别。'],
  ['js_core/event_loop', 'ai/llm-sse-streaming-chat', '把异步回调放进真实的逐段回复里。'],
  ['ai/llm-sse-streaming-chat', 'ai/llm-sse-to-ai-sdk', '对照手写的流解析器，看 SDK 接管了哪些步骤。'],
  ['ai/llm-sse-to-ai-sdk', 'ai/rag-knowledge-base', '从传递消息转到选取能支撑回答的原文。'],
  ['ai/rag-knowledge-base', 'ai/agent-loop-guardrails-mcp', '检索变成可重复调用的工具后，找出停止循环的条件。'],
  ['algorithm/array', 'algorithm/binary_search', '从有序数组的两个下标，过渡到每轮缩小查找区间。'],
  ['algorithm/binary_search', 'algorithm/tree_binary', '对比有序数组和搜索树每次能排除多少候选。'],
  ['algorithm/recursion', 'algorithm/tree', '跟踪递归返回的位置，再手推一次深度优先遍历。'],
  ['algorithm/tree', 'algorithm/tree_binary', '在遍历上加上大小约束，试着按序读出节点。'],
  ['algorithm/array', 'algorithm/sliding_window', '把两个下标看成窗口，移一步时只更新进出的元素。'],
  ['algorithm/hash', 'algorithm/array', '比较用 Set 去重和有序数组原地去重的空间开销。'],
  ['design_patterns/observer', 'vue/reactive', '比较手动订阅与读取属性时自动收集依赖。'],
  ['vue/reactive', 'vue/runtime', '追踪状态变化如何触发界面更新。'],
  ['frontend/rendering', 'vue/ssr', '对比浏览器构建页面和服务端先送来 HTML 的首屏过程。'],
  ['english/grammar-essence/simple-sentence', 'english/grammar-theater/be-empty-verb', '从句子骨架找出 be，再判断后面的分词在做什么。'],
  ['english/grammar-theater/be-empty-verb', 'english/grammar-theater/active-passive-voice', '先分清状态和动作，再决定交接说明让谁做主语。'],
  ['english/grammar-theater/active-passive-voice', 'english/grammar/tenses', '改写成被动后，核对原句的时态和进度有没有丢。'],
  ['english/grammar/tenses', 'english/grammar-theater/tense-reference', '把时态表放进真实的故障复盘，找参照时间。'],
  ['english/grammar-theater/tense-reference', 'english/grammar-theater/release-rewrite', '用发布时间线检查整段交接说明。'],
]

// Audited section anchors and a concrete self-check for each featured topic.
type Lesson = readonly [number, number, string]
export const tasks: Record<string, Lesson> = {
  'js_core/scope': [5, 7, '把折扣函数移进另一层，预测它读到哪个变量。'],
  'js_core/closure': [3, 9, '给 A 点两次赞、B 点一次，解释两个计数为何独立。'],
  'js_core/this': [6, 10, '把同一个方法交给两篇文章，预测哪一篇会变化。'],
  'js_core/prototype': [2, 8, '给对象加同名方法，判断先找到哪一个。'],
  'js_core/promise': [6, 16, '去掉回调里的 return，预测下一个 then 收到什么。'],
  'js_core/event_loop': [6, 8, '先写出输出顺序，再核对任务与微任务。'],
  'ai/llm-sse-streaming-chat': [2, 5, '追踪一段文字到达页面的过程，再找停止信号。'],
  'ai/llm-sse-to-ai-sdk': [3, 4, '数一数一次工具调用需要几次模型请求。'],
  'ai/rag-knowledge-base': [0, 4, '在增强实验中对比向量检索和混合检索，解释为什么按名次合并。'],
  'ai/agent-loop-guardrails-mcp': [1, 3, '比较工具超时和用户取消，再试试限制模型步数。'],
  'algorithm/binary_search': [3, 4, '先找重复价格的左边界，再试一个空区间。'],
  'algorithm/array': [1, 3, '画出两个下标，每移动一次就说出排除了什么。'],
  'algorithm/tree_binary': [1, 2, '换个插入顺序，比较找到同一个值需要几步。'],
  'algorithm/recursion': [3, 4, '跟踪一次返回，找出递归的停止条件。'],
  'algorithm/stack_practice': [1, 3, '让第二个上传先完成，检查结果放在哪一格。'],
  'english/grammar-theater/be-empty-verb': [1, 4, '判断分词描述的是一次动作还是一个状态。'],
  'english/grammar-theater/active-passive-voice': [2, 4, '用主动和被动各写一次交接说明，比较主语。'],
  'english/grammar/tenses': [3, 4, '对照一般现在时与现在进行时，找进度线索。'],
  'frontend/rendering': [1, 8, '找出改动元素尺寸后需要重做的步骤。'],
  'vue/ssr': [1, 3, '区分收到 HTML 和页面可以交互的时刻。'],
  'vue/reactive': [2, 4, '读写同一属性，追踪依赖收集与通知。'],
}

export const terms: [RegExp, string][] = [
  [/rag|检索|知识库/i, 'ai/rag-knowledge-base'], [/agent|智能体|mcp/i, 'ai/agent-loop-guardrails-mcp'],
  [/ai\s*sdk/i, 'ai/llm-sse-to-ai-sdk'], [/sse|流式|ai\s*工程|大模型|ai\s*应用/i, 'ai/llm-sse-streaming-chat'],
  [/闭包|点赞|closure/i, 'js_core/closure'], [/事件循环|微任务|event\s*loop/i, 'js_core/event_loop'],
  [/promise|异步/i, 'js_core/promise'], [/二分|有序查找/, 'algorithm/binary_search'],
  [/被动|语态|英文交接/, 'english/grammar-theater/active-passive-voice'],
  [/静态页|vite-react-static|服务端渲染|ssr/i, 'vue/ssr'],
  [/递归/, 'algorithm/recursion'], [/算法|数据结构/, 'algorithm/array'],
  [/英语|语法/, 'english/grammar-essence/simple-sentence'], [/vue/i, 'vue/reactive'],
  [/javascript|\bjs\b|前端/i, 'js_core/scope'], [/\bai\b/i, 'ai/llm-sse-streaming-chat'],
]
