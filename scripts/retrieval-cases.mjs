// P2 v1. A hit needs a published route, an allowed section AND a literal supporting passage.
// Each positive permits opening the original, never an unrelated demo, profile or site tool.
export const questions = [
  ['为什么两个点赞按钮的数字会一起变？', 'js_core', { 3: '两个点赞按钮都读写同一个 count', 9: '创建的却是两份变量' }],
  ['为什么三个按钮都打印 3？', 'js_core', { 15: '最后一次判断' }],
  ['Promise 链里少写一个 return 会怎样？', 'js_core', { 16: '这个回调就返回 undefined' }],
  ['then 的回调和 setTimeout 的回调谁先执行？', 'js_core', { 8: '最后才执行定时器回调' }],
  ['writableFinished 为 false 说明什么', 'ai/llm-sse-streaming-chat', { 5: '只保证本侧响应写完' }],
  ['RRF 为什么不能直接把两路分数相加？', 'ai/rag-knowledge-base', { 4: '融合只认名次不认分数' }],
  ['Agent 如何限制单工具超时和 token 预算？', 'ai/agent-loop-guardrails-mcp', { 3: '取消信号发给工具' }],
  ['instanceof 为什么能判断原型链？', 'js_core', { 10: '原型链寻找当前' }],
  ['怎么理解暂时性死区 TDZ？', 'js_core', { 17: '执行到声明之前还不能读' }],
  ['Promise.allSettled 里面有一个失败怎么办？', 'js_core', { 11: '它会等三项全都结束' }],
  ['Promise.any 在什么情况下收到 AggregateError？', 'js_core', { 13: '两边都失败' }],
  ['Vue3 的 Proxy 怎么拦截整个对象？', 'vue', { 2: '整个对象套一层拦截网' }],
  ['async 和 defer 谁保证执行顺序？', 'frontend/rendering', { 14: '不保证顺序' }],
  ['二分查找商品价格区间，起点和终点怎么找？', 'algorithm/binary_search', { 3: '遇到 100 还要往左找' }],
  ['被动语态的 is being rebuilt 是什么进度？', 'english/grammar', { 6: '动作还在进行' }],
  ['英语里的关系从句为什么可以省略 that？', 'english/grammar', { 3: '作宾语的关系词可以省略' }],
  ['现在完成时和过去完成时，has eaten 和 had eaten 怎么选？', 'english/grammar', { 5: '完成式也能讲延续' }],
  ['从句简化后 After washing the dishes 是谁洗碗？', 'english/grammar', { 4: '主语 the cat' }],
  ['只看棋谱的 Othello-GPT 怎么知道棋盘状态？', 'ai/why-ai-is-smart', { 10: '干预模型内部与某个格子有关的表示' }],
  ['找票模型练习题全对，为什么四次交换还会猜错？', 'ai/why-ai-is-smart', { 7: '把学到的本事用在新题上' }],
  ['反向传播和梯度下降各干什么？', 'ai/how-ai-learns', { 5: '它负责算坡度' }],
  ['为什么换了坐垫，猫门就认错了阿橘？', 'ai/how-ai-learns', { 6: '屁股底下，全是红垫' }],
  ['因果掩码为什么不让它看到后面的词？', 'ai/how-attention-works', { 2: '只许看自己和左边' }],
  ['自注意力里换掉鱼的 V 会怎样？', 'ai/how-attention-works', { 5: '偷偷递给它虾的两个数' }],
  ['监督微调时拿什么当标准？', 'ai/how-ai-follows-instructions', { 3: '拿我希望它交出来的回答当标准' }],
  ['直接偏好优化为什么要留一份底稿？', 'ai/how-ai-follows-instructions', { 6: '得跟原来的比，才知道这一票把天平往哪边推了多少' }],
  ['选最早散场的节目，为什么能放心贪心？', 'algorithm', { 2: '朋友原来赶得上的第二场' }],
  ['回溯擦掉话剧时还要恢复什么？', 'algorithm', { 5: '你得把时间也从 15:00 拨回去' }],
  ['每人最多看两场，为什么要记住剩余名额？', 'algorithm', { 10: '行号和剩余名额' }],
  ['RAG 是什么？', 'ai/rag-knowledge-base', { 0: 'RAG 让 AI 先查资料再回答' }],
  ['阿橘找文章需要调用模型吗？', 'ai/aju-article-lookup', { 1: '拿去查站内索引' }],
  ['光环的倍率怎么影响页面宽度？', 'ai/codex-animation-check', { 3: '缩小倍率就够了' }],
]
// No published evidence or permission to invent a reference.
export const absent = ['如何做红烧肉？', 'Kotlin 协程有哪些文章？', 'Rust 借用检查器', '明天天气如何？', '巴黎旅游路线',
  'Jay 的工资是多少？', '站内有量子纠缠的文章吗？', 'Docker Compose 部署 PostgreSQL 教程', '讲讲黑洞的形成', '如何训练马拉松？']

// Second round of paraphrases, indexed by the original question and evidence above.
export const variants = [
 [0, '两篇文章点赞时怎样让每个按钮单独计数？'],
 [1, '循环结束后用 var 绑定的回调怎么打印相同编号？'],
 [2, '为什么箭头函数改成大括号后下一个 then 收到了 undefined？'],
 [3, 'queueMicrotask 和定时器回调哪个更早？'],
 [4, 'Node 的 writableFinished 和 [DONE] 是一回事吗？'],
 [5, 'RRF 合并候选只看名次吗？'],
 [10, 'AggregateError 和 Promise.any 的关系？'],
 [7, 'instanceof 如何沿着链寻找构造函数的 prototype？'],
 [16, '现在完成时能讲延续到现在的事情吗？'],
 [12, 'defer 会打断 HTML 解析吗？'],
 [13, '二分查找重复价格怎么确定左右边界？'],
]

export const restatements = ['请再换种说法', '能举个更简单的例子吗？', '能换个更简单的例子吗？']
// Kept separate so the original 3 × 43 baseline remains comparable.
export const informalFollowups = ['可以说得简单一点吗？', '听不懂，有更直观的比喻吗？']

// Directory requests have to land on a published, quotable section, even without generation.
export const frontendCases = [
  ['Promise.all', 'promise-pool', '任务函数'],
  ['流式渲染', 'streaming-lag', '流式渲染'],
  ['旧页面', 'old-page-release', '旧页面'],
]
