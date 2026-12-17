// P2 v1. A hit needs a published route, an allowed section AND a literal supporting passage.
// Each positive permits opening the original, never an unrelated demo, profile or site tool.
export const questions = [
  ['为什么两个点赞按钮的数字会一起变？', 'js_core/closure', { 4: '每次调用都会得到一个新的', 8: '创建的却是两份变量', 15: '它们各有一个计数' }],
  ['为什么三个按钮都打印 3？', 'js_core/closure', { 5: '最后一次判断' }],
  ['Promise 链里少写一个 return 会怎样？', 'js_core/promise', { 16: '这个回调就返回 undefined' }],
  ['then 的回调和 setTimeout 的回调谁先执行？', 'js_core/event_loop', { 8: '最后才执行定时器回调', 6: '排进微任务队列' }],
  ['writableFinished 为 false 说明什么', 'ai/llm-sse-streaming-chat', { 5: '只保证本侧响应写完' }],
  ['RRF 为什么不能直接把两路分数相加？', 'ai/rag-knowledge-base', { 4: '融合只认名次不认分数' }],
  ['Agent 如何限制单工具超时和 token 预算？', 'ai/agent-loop-guardrails-mcp', { 3: '取消信号发给工具' }],
  ['instanceof 为什么能判断原型链？', 'js_core/prototype', { 10: '原型链寻找当前' }],
  ['怎么理解暂时性死区 TDZ？', 'js_core/scope', { 7: '执行到声明之前还不能读' }],
  ['Promise.allSettled 里面有一个失败怎么办？', 'js_core/promise', { 11: '它会等三项全都结束' }],
  ['Promise.any 在什么情况下收到 AggregateError？', 'js_core/promise', { 13: '两边都失败' }],
  ['Vue3 的 Proxy 怎么拦截整个对象？', 'vue/reactive', { 4: '整个对象套一层拦截网' }],
  ['async 和 defer 谁保证执行顺序？', 'frontend/rendering', { 14: '不保证顺序' }],
  ['观察者和发布订阅模式的区别在哪里？', 'design_patterns/observer', { 11: '粉丝向平台订阅频道' }],
  ['二分查找商品价格区间，起点和终点怎么找？', 'algorithm/binary_search', { 3: '遇到 100 还要往左找' }],
  ['滑动窗口每次往右挪一格要重新算合计吗？', 'algorithm/sliding_window', { 1: '左边少一个数' }],
  ['上传文件时第二个先完成，结果不能直接 push 吗？', 'algorithm/stack_practice', { 3: '依然写进 results' }],
  ['堆里下标 i 怎么找两个孩子？', 'algorithm/heap', { 3: '2*i+1 和 2*i+2' }],
  ['递归调用层级太深会怎样？', 'algorithm/recursion', { 4: '超过调用栈的容量' }],
  ['对撞指针如何判断 level 这样的回文？', 'algorithm/array', { 3: '这两个下标越走越近' }],
  ['被动语态的 is being rebuilt 是什么进度？', 'english/grammar-theater/active-passive-voice', { 3: '保留被动关系' }],
  ['remember to restart 和记得做过有何区别？', 'english/grammar-theater/gerund-infinitive', { 2: '重启是这条提醒指向的任务' }],
  ['a number of 和 the number of 的主谓一致怎么判断？', 'english/grammar-theater/subject-verb-agreement', { 3: '复数可数名词和复数动词' }],
  ['Only then 和 Never 放句首怎么倒装？', 'english/grammar-theater/inversion', { 3: '原有的 could 移到主语前' }],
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
 [22, '主谓一致里 the number of 后接单数吗？'],
 [12, 'defer 会打断 HTML 解析吗？'],
 [14, '二分查找重复价格怎么确定左右边界？'],
 [18, '递归为什么会把调用栈撑爆？']
]
