import { z } from 'zod'
import { readingLinks } from './readingLinks.js'

// A plan contains public catalog IDs and choices only. It is never an instruction to run a tool.
const path = z.string().regex(/^\/posts\/[\w/-]+$/).max(256)
export const studySchema = z.object({
  target: path,
  topic: z.enum(['ssr', 'nextTick', 'backtracking', 'dp', 'diagnosis']).optional(),
  minutes: z.int().min(1).max(60),
  level: z.enum(['beginner', 'familiar']),
  practice: z.boolean(),
  omit: z.array(path).max(10),
}).transform(plan => {
  const festival = '/posts/algorithm'
  if (plan.target === festival + '/greedy') return { ...plan, target: festival }
  if (plan.target === festival + '/backtracking') return { ...plan, target: festival, topic: 'backtracking' as const }
  if (plan.target === festival + '/dynamic-programming') return { ...plan, target: festival, topic: 'dp' as const }
  return plan
})
export type Study = z.infer<typeof studySchema>

export const diagnosisTarget = '/posts/ai/rag-knowledge-base'
export const diagnosisGoal = '对照候选、编号和时间，找出回答错在哪一步。'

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
  ['js_core/promise', 'ai/llm-sse-streaming-chat', '对照异步请求和流式回复，看看收到响应时正文写完了没有。'],
  ['js_core/event_loop', 'ai/llm-sse-streaming-chat', '把异步回调放进真实的逐段回复里。'],
  ['ai/why-ai-is-smart', 'ai/how-ai-learns', '上回给红凳子加了 8 分，这回亲手训练一扇猫门，看看它怎么学会认坐垫。'],
  ['ai/how-ai-learns', 'ai/how-attention-works', '沿着鱼和冰箱那两句话，从词块编号看到下一块的概率。'],
  ['ai/how-attention-works', 'ai/how-ai-follows-instructions', '下一块也可以是代码。拿一句店规考它，再看看谁把试账结果送回上文。'],
  ['ai/how-ai-follows-instructions', 'ai/agent-loop-guardrails-mcp', '把试账换成读代码，逐步核对模型提出的请求和实际执行的工具。'],
  ...readingLinks,
  ['ai/ai-fullstack-workflow', 'ai/codex-order-lab', '把评审时写下的验收条件用在两套订单服务上。'],
  ['ai/why-ai-is-smart', 'ai/rag-knowledge-base', '从缺失的交换记录出发，看怎样查到原始资料再回答。'],
  ['ai/llm-sse-streaming-chat', 'ai/llm-sse-to-ai-sdk', '对照手写的流解析器，看 SDK 接管了哪些步骤。'],
  ['ai/llm-sse-to-ai-sdk', 'ai/rag-knowledge-base', '从传递消息转到选取能支撑回答的原文。'],
  ['ai/rag-knowledge-base', 'ai/agent-loop-guardrails-mcp', '检索变成可重复调用的工具后，找出停止循环的条件。'],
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
  'ai/talking-to-ai': [1, 3, '把喜欢乙换成喜欢甲，门槛的变化还能归给偏好吗？'],
  'ai/codex-independent-judgment': [2, 4, '把 12 张票分成几组独立判断，找出改选的条件。'],
  'ai/growing-with-ai': [2, 7, '找一次做过的任务，写下换个场景你会多检查什么。'],
  'ai/ai-fullstack-workflow': [1, 14, '给一条需求设计一种会通过普通自测的错误实现。'],
  'ai/codex-order-lab': [2, 9, '让两次待付款查询倒序返回，比较页面保留了哪次结果。'],
  'ai/codex-animation-check': [1, 3, '保留 1.6 倍，只减小角度，检查页面最宽时的读数。'],
  'ai/aju-article-lookup': [1, 2, '对照三种问法，区分查原文和调用模型。'],
  'ai/full-context-or-retrieval': [1, 3, '分别找出普通页面和客服工作台在大促期间适用的规定。'],
  'ai/context-first-text': [2, 1, '比较换开头和只改末尾时，长请求的命中量和首段时间。'],
  'frontend/streaming-markdown': [1, 2, '只解析第一段，看看后面的链接定义还会不会生效。'],
  'ai/research-agent-or-tools': [2, 1, '区分扫描条目和候选文件，再列出重启后必须保留的记录。'],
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
  'algorithm': [2, 1, '把话剧换成魔术，看看哪一场也能看了。'],
  'algorithm/binary_search': [3, 4, '先找重复价格的左边界，再试一个空区间。'],
  'algorithm/tree': [1, 3, '换两种走法读第三个节点，再找离根最近的错误。'],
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
  if (slug === 'algorithm' && topic === 'backtracking') return [5, 5, '退掉话剧，确认有哪些票重新可以选了。']
  if (slug === 'algorithm' && topic === 'dp') return [7, 9, '把民谣调到 6 分，看看相声那一行为什么也变了。']
  if (slug === 'vue' && topic === 'ssr') return [7, 7, '停用脚本，区分收到 HTML 和页面可以交互的时刻。']
  if (slug === 'vue' && topic === 'nextTick') return [5, 5, '同步连加三次，回看 nextTick 前后的 DOM 文字。']
  return tasks[slug]
}

export const terms: [RegExp, string][] = [
  [/[跟和与]\s*AI\s*说话|AI\s*迎合|你确定吗|夸奖和批评/i, 'ai/talking-to-ai'],
  [/开发者成长|自己也在进步|和\s*AI\s*一起成长/i, 'ai/growing-with-ai'],
  [/订单实操|订单系统|订单管理|订单竞态/, 'ai/codex-order-lab'],
  [/全栈开发|AI\s*工作流|全栈工作流/i, 'ai/ai-fullstack-workflow'],
  [/2\s*px|动画验收|逐帧检查/i, 'ai/codex-animation-check'],
  [/语序实验|阿橘找文章|站内检索/, 'ai/aju-article-lookup'],
  [/全文与检索|全文和检索|检索对照|全文问答/, 'ai/full-context-or-retrieval'],
  [/首段时间|首段延迟|首字延迟|前缀缓存|前缀复用|KV\s*Cache|\bTTFT\b/i, 'ai/context-first-text'],
  [/流式\s*Markdown|聊天里的星号/i, 'frontend/streaming-markdown'],
  [/调研台|调研\s*Agent/i, 'ai/research-agent-or-tools'],
  [/(?<![\w-])react\b|\b(?:jsx|tsx|useState|useEffect|useRef|useMemo)\b/i, 'frontend/react-for-vue'],
  [/rag|检索|知识库/i, 'ai/rag-knowledge-base'], [/agent|智能体|mcp/i, 'ai/agent-loop-guardrails-mcp'],
  [/ai\s*sdk/i, 'ai/llm-sse-to-ai-sdk'], [/sse|流式|ai\s*工程|ai\s*应用/i, 'ai/llm-sse-streaming-chat'],
  [/学会写代码|写完代码|自己干活|代码生成|后训练|监督微调|指令微调|听指令|偏好学习|直接偏好优化|\b(?:sft|dpo|rlhf|instructgpt)\b/i, 'ai/how-ai-follows-instructions'],
  [/我先说了自己的看法|晚一点告诉 Codex|Codex 的判断|独立判断|锚定效应|隐性迎合/i, 'ai/codex-independent-judgment'],
  [/一句话进入\s*AI|读到「它」|嵌入向量|注意力|因果掩码|\b(?:transformer|attention|qkv)\b|鱼和冰箱/i, 'ai/how-attention-works'],
  [/反向传播|损失函数|梯度下降|神经元|过拟合|猫门|自监督学习|没有人教它规则/, 'ai/how-ai-learns'],
  [/人工智能|语言模型|大模型|\bllm\b|机器学习|神经网络|深度学习|ai\s*为什么这么聪明|黑白棋/i, 'ai/why-ai-is-smart'],
  [/作用域|scope/i, 'js_core/scope'], [/原型|prototype/i, 'js_core/prototype'], [/\bthis\b/i, 'js_core/this'], [/值与类型|类型转换/, 'js_core/type'],
  [/闭包|点赞|closure/i, 'js_core/closure'], [/事件循环|微任务|event\s*loop/i, 'js_core/event_loop'],
  [/遍历一棵树|两种遍历顺序|树的?遍历|深度优先|广度优先|\b[DB]FS\b/i, 'algorithm/tree'],

  [/一次点击后的三个时刻|一次点击.*画面|点击.*变成画面|结算中.*去哪/, 'frontend/click-to-screen'],
  [/promise|异步/i, 'js_core/promise'], [/二分|有序查找/, 'algorithm/binary_search'],
  [/静态页|sidepages|服务端渲染|ssr|hydration|vue|响应式|nexttick/i, 'vue'],
  [/贪心|最早散场|活动选择|回溯|剪枝|动态规划|带权区间调度|\bDP\b|六场演出|^节目单$|^算法$/i, 'algorithm'],
  [/英语|语法|被动|语态|时态|从句/, 'english/grammar'],
  [/浏览器的底层逻辑|浏览器渲染|渲染流程|重绘|回流|布局抖动|cssom|defer/i, 'frontend/rendering'],
  [/javascript|\bjs\b|前端/i, 'js_core/type'], [/\bai\b/i, 'ai/why-ai-is-smart'],
]
