import type { LessonNode, LessonStep, LessonPath } from './lesson.js'

export const streamPath = '/posts/ai/llm-sse-streaming-chat/'
export const streamHelpPath = '/api/articles/streaming/help'
export const streamRevision = 'day11-v1'
const api = 'public/api-client.mjs'
const server = 'server.mjs'
const chat = 'public/chat.mjs'
const parser = 'public/sse-parser.mjs'
const store = 'public/store.mjs'

function step(label: string, file: string, start: number, end: number, why: string): LessonStep {
  return { label, file, start, end, why }
}

// Keep public links stable even when the teaching order changes.
const anchors = new Map(['send', 'frame', 'follow', 'finish', 'close', 'first'].map((id, i) => [id, 'heading-' + (i + 1)]))

function stop(id: string, lane: string, column: number, label: string, name: string, payload: string,
  plain: string, technical: string, example: string, counter: string, question: string, answer: string,
  focus: [number, number], ...steps: LessonStep[]): LessonNode {
  return { id, lane, column, label, name, payload, anchor: anchors.get(id) ?? 'stream-' + id, separate: id === 'broken', plain, technical, example, counter,
    tip: { question, answer, step: 0 }, focus, initial: 0, steps }
}

const reply = [
  stop('send', 'ui', 0, '发出问题', 'Fetch POST', 'messages',
    '点发送后，网页把你的话加到消息列表里，发给本站服务器。', 'POST 请求体带 messages 和 temperature。Fetch 可以同时提交 JSON、读取响应流并绑定取消信号。',
    'user → 记住，我的代号是青梧', '只把文字画在气泡里，后端收不到它。', '为什么不用 EventSource？',
    '原生 EventSource 用 GET 建立连接。这里要用 POST 传对话历史，所以用 Fetch 读返回的 SSE。', [38, 45],
    step('发送请求', api, 34, 50, 'Content-Type 描述发出的 JSON，Accept 表示希望收到事件流。'),
    step('读取响应', api, 52, 74, '先检查状态和媒体类型，错误响应可能是普通 JSON。')),
  stop('proxy', 'server', 0, '校验并转发', 'Node 代理', 'stream',
    '浏览器只联系自己的 Node 服务。Node 检查消息，再拿服务端密钥发起第二次请求。', '代理限制入站大小、校验角色和末条 user 消息。给上游的请求由服务端重新组装，设置 stream 为 true。',
    '浏览器 → /api/chat → DeepSeek', '密钥写进前端环境变量，打包后浏览器就能读到。', '浏览器已经做了校验，为什么还要再检查？',
    '服务端也可能收到其他客户端的请求。还要在读取过程中累计实际字节，不能只看 Content-Length。', [49, 54],
    step('校验消息', server, 40, 76, '边读边检查 64 KiB 上限，再解码、解析、检查字段。'),
    step('请求上游', server, 127, 144, '密钥来自 Node 环境。上下游请求各有自己的响应和取消信号。')),
  stop('generate', 'model', 1, '分段生成', 'SSE 增量', 'data',
    '模型陆续发回几条事件，每条可以带一小段新文字。', 'DeepSeek 的事件用 data 字段承载 JSON。choices[0].delta.content 是新增文本，首帧可能只有 role。',
    '「你好」 → 「青」 → 「梧」', '把每个网络块都当成一个 token，会算错用量。', '一条事件就是一个字吗？',
    '一个片段可以有多个字，也可能只有角色、结束原因或用量。只追加非空正文。', [92, 97],
    step('识别正文', api, 88, 99, '从客户端接收代码看返回协议。模型内部的生成过程不在项目源码中。'),
    step('启用流式输出', server, 127, 144, '上游请求带 stream，浏览器仍需主动逐段读取。')),
  stop('relay', 'server', 1, '转发字节', '流与背压', 'bytes',
    '代理收到一块就往下游写一块。浏览器读得慢时，代理先等一等。', 'res.write 返回 false 表示写缓冲已满。等待 drain 再从上游读取，避免积压。',
    '上游 body → reader.read() → res.write()', '直接 await upstream.text() 会等到整段结束。', '为什么写入返回 false 时不用重发？',
    'Node 已经接收了这一块。false 提醒调用方等缓冲腾出空间，重发会让正文重复。', [84, 90],
    step('转发与等待', server, 77, 95, '逐块透传，等待 drain 也要传入 signal，保证等候中可以取消。'),
    step('响应头', server, 165, 172, '发送 SSE 响应头后再开始转发，正常读完后调用 end。')),
  stop('decode', 'browser', 1, '还原文字', 'UTF-8 解码', 'decoded',
    '「你」占三个字节。第一块只有 E4，解码器把它留下，等 BD A0 到了再拼成字。', '整条响应共用一个 TextDecoder。stream: true 暂存不完整的字符，EOF 时用无参数 decode() 收尾。',
    'E4 + BD A0 → 你', '每次读取都新建解码器，第一块留下的 E4 就丢了。', '为什么最后还要调用一次 decode()？',
    '这次调用会检查最后一个字符是否完整。项目开启了 fatal，缺少字节时解码器会抛错。', [11, 13],
    step('保留跨块字符', parser, 1, 14, 'reader.read() 给的是字节。解码器先处理字符边界，buffer 再处理事件边界。'),
    step('释放读取器', parser, 41, 53, '提前退出时取消剩余读取，最终释放锁。')),
  stop('frame', 'browser', 2, '拼出事件', 'SSE 组帧', 'event',
    '解出「你好」时，事件可能还没结束。读到空行，才把这一条交给页面。', 'buffer 留下半行，dataLines 收集当前事件的 data 字段。识别 CR、LF 和 CRLF 后，遇到空行才派发。',
    'data 行 + 空行 → 一条事件', '直接按两个换行符切分，遇到 CRLF 可能一直不出字。', '为什么要把行尾的 CR 留到下一块？',
    '下一块可能以 LF 开头。如果把这对字符算作两次换行，就会凭空多出一个空行。', [18, 24],
    step('识别空行', parser, 15, 31, '末尾 CR 先等一块。遇到空行就清空这一帧的状态，只派发带 data 的事件。'),
    step('拆字段', parser, 33, 42, '忽略冒号开头的注释，多行 data 用换行连接。EOF 不会补出缺少的空行。')),
  stop('delta', 'browser', 3, '取出新文字', 'delta.content', 'delta',
    '从事件里提取新增的文字。比如上一段是「你好」，这次只取「青」。', '先匹配 [DONE]，再解析 JSON。取第一条 choice 的增量，交给 onDelta。',
    '已有「你好」 + 增量「青」', '把 [DONE] 当作 JSON 解析会抛错。', '有事件却没出字，哪里出了问题？',
    '先检查事件内容。角色帧、用量帧都可能没有正文，只有非空字符串才触发 onDelta。', [94, 98],
    step('提取增量', api, 81, 99, '记录 finish_reason、最近一次非空 usage 和首段正文时间。'),
    step('交给气泡', chat, 286, 298, '回调把增量累加到本轮的 answer。')),
  stop('paint', 'ui', 3, '更新气泡', '增量渲染', 'answer',
    '把新文字接到旧文字后面，在同一个气泡里显示。', 'answer 累积全文。下一帧还没绘制时，新增量沿用已安排的 requestAnimationFrame。',
    '你好 → 你好青 → 你好青梧', '每次都用最新片段覆盖气泡，最后只剩一个「梧」。', '为什么收到三次增量，页面可能只更新一次？',
    '在同一帧到来的文字可以一起画。用户切换到其他会话时，原会话还会继续积累正文。', [292, 297],
    step('合并刷新', chat, 286, 303, '只有当前可见的会话才安排下一次绘制。'),
    step('渲染与滚动', chat, 259, 284, '用累计正文更新 Markdown。渲染失败时回退到纯文本，读者上滑后不抢滚动位置。')),
  stop('finish', 'browser', 4, '确认结束', '[DONE]', 'result',
    '最后一个字出现后，页面还在等模型发来结束标记。', 'streamChat 收到 [DONE] 才正常返回。循环耗尽却没有标记时抛出 interrupted。',
    '正文 + [DONE] → 可以提交', 'HTTP 200 后网络也可能中断。', 'finish_reason 是 length 也能保存吗？',
    'Day 11 收到正文和 [DONE] 后照常保存，同时提示达到了输出长度限制。', [82, 86],
    step('识别结束标记', api, 80, 106, 'EOF 只代表字节流结束。检查哨兵可以发现提前关闭的响应。'),
    step('确认正文', chat, 327, 336, '没有可显示的正文，即便正常返回也不写入历史。')),
]

const memory = [
  stop('commit', 'ui', 0, '确认这一轮', '提交条件', 'turn',
    '气泡有字就能显示。要把问答写进历史，还得收到结束标记。', 'streamChat 返回后再次检查取消信号、会话和非空 answer，再提交整轮。',
    'user + assistant → 一轮', '每来一个片段就写入正式历史，停止后会留下半个回答。', '为什么能看见回答，追问却丢了代号？',
    '收到「梧」时，气泡里的字已经齐了。可要是在 [DONE] 到达前断线，这一轮就不会提交。下一次提问时，发给模型的历史里连「记住，我的代号是青梧」也没有。', [327, 331],
    step('提交前检查', chat, 327, 337, '调用 recordTurn 前有三道检查。成功后再持久化。'),
    step('等待结束', api, 81, 87, '识别结束标记后才会返回结果。')),
  stop('record', 'store', 0, '保存问答', 'recordTurn', 'turns',
    '新回答追加到会话末尾。重新生成时，用新结果替换原来的回答。', '把问答和指标放在同一个 turn，按 index 调用 splice。成功请求的费用另行累计。',
    '重做第二轮 → 替换下标 1', '重新生成直接 push，上一轮就会出现两次。', '重新生成失败会丢失原回答吗？',
    '成功后才替换历史。失败时恢复上次成功的文字和统计。', [113, 116],
    step('更新指定位置', store, 107, 117, 'index 默认为数组长度，传入旧位置时只替换一项。'),
    step('失败回滚', chat, 343, 360, '有 previousTurn 就恢复它，普通失败不追加到上下文。')),
  stop('session', 'ui', 1, '切换会话', '会话隔离', 'session',
    'A 还在生成时可以打开 B。A 的字继续写回 A，B 有自己的历史。', 'runTurn 闭包持有发起请求时的 session 与 view，stillExists 检查会话是否已删除。',
    'A 有青梧，B 是新会话', '如果收到增量后才查询当前会话，就可能把 A 的回答画进 B。', '刷新后历史从哪里来？',
    'Day 11 把已保存的会话写进本机存储，重新打开时再恢复。进行中的网络请求不会随存储恢复。', [214, 220],
    step('绑定会话', chat, 196, 222, '每个视图独立保存进行中的请求。'),
    step('持久化', store, 55, 62, '将可恢复的状态序列化写入本机。')),
  stop('trim', 'store', 2, '裁剪历史', '上下文预算', 'recent',
    '先放当前问题，再从最近一轮往前加。遇到放不下的一轮，就把它和更早的对话一起省去。', '默认保留最近 10 轮，序列化请求最多 48 KiB。预算包含 system、当前问题、temperature 和 JSON 字段。',
    '48 KiB 请求预算 < 64 KiB 代理上限', '按字符串长度估算中文请求，可能低估 UTF-8 字节数。', '48 KiB 就等于模型的上下文窗口吗？',
    '这里限制的是网络请求的字节数。模型按 token 计算上下文，两者没有固定换算比例。', [74, 78],
    step('计算字节', store, 64, 78, '单独的系统提示和当前问题都放不下时直接报错。'),
    step('成对保留', store, 79, 94, '遇到放不下的整轮就停止，保持最近的上下文连续。')),
  stop('follow', 'browser', 3, '带上前文', 'buildRequest', 'nextRequest',
    '追问时，模型会重新读到这次携带的历史。去掉第一轮，再看看请求里还有没有「青梧」。', '将 system、recent、当前 user 依次放入 messages。重新生成时 historyLength 截到该轮之前。',
    '四次请求依次有 1、3、3、5 条消息', '重做第二轮时带着第二轮旧回答，会影响新回答。', '重新生成怎么判断替换成功？',
    '先看重做时有没有排除旧答复，再看下一次追问有没有带上新答复。', [89, 94],
    step('组装请求', store, 79, 95, '返回 messages、请求字节和省略轮数，页面可以解释缺失的历史。'),
    step('指定历史终点', chat, 206, 213, '重做第二轮时 turn.index 为 1，只取它之前的一轮。')),
]

const cancel = [
  stop('abort', 'ui', 0, '点击停止', 'AbortController', 'signal',
    '点「停止」只取消当前会话里正在生成的回答，其他会话不受影响。', '每轮拥有独立的 controller，停止时触发 abort()，signal 同时传给 fetch 和读取逻辑。',
    '停止 A，B 仍可继续', '复用已取消的 signal，下一次请求也会立刻失败。', '取消会让已经显示的字消失吗？',
    '首次回答保留已显示的文字并标记停止。重新生成中止时会恢复原来的成功回答。', [400, 406],
    step('停止本轮', chat, 399, 407, '先找到 active，再取消这个请求。'),
    step('传入信号', api, 37, 49, 'fetch 监听 signal，取消后可以在异常处理里辨别原因。')),
  stop('close', 'server', 1, '发现关闭', '响应 close', 'close',
    'Node 发现浏览器不再接收回答，先检查这条响应是否已写完。', '监听 res 的 close。writableFinished 只保证本侧响应写完，不能证明模型成功结束。',
    'close + 未写完 → 取消上游', '如果读完请求体就取消，问题刚发完，回答就被截断了。', '为什么监听 res 而不是 req？',
    '浏览器传来的问题可能早就读完了。正在持续写入的是返回给浏览器的响应。', [110, 118],
    step('监听响应关闭', server, 110, 118, '正常写完也可能触发 close，所以先检查 writableFinished。'),
    step('移除监听', server, 187, 192, '清除超时和监听，避免请求结束后仍触发。')),
  stop('upstream', 'model', 2, '取消上游', '上游 signal', 'abort',
    '代理取消向模型发出的那条请求。模型服务何时停止计算，要看服务商的记录。', 'Node 将自己的 signal 交给上游 fetch。下游提前关闭时调用 controller.abort()。',
    '浏览器取消 → Node 取消上游 Fetch', '前端停止出字不能证明服务商已停止计费。', '停止后怎么确认取消传出去了？',
    '查看同一 request ID 的 downstream_closed 日志和 abort 调用。模型服务的实际用量另查账单。', [139, 144],
    step('绑定上游请求', server, 127, 144, 'signal 属于服务端控制器，和浏览器的控制器分别管理两段请求。'),
    step('传播取消', server, 110, 118, '检测到非正常关闭才取消。')),
  stop('broken', 'server', 3, '意外断流', '流中错误', 'EOF',
    '如果模型服务中途断开，代理要让浏览器识别出这次回答不完整。', '响应头发出前可以返回 HTTP 错误。开始转发后直接销毁失败的响应，客户端将读取异常或缺失的 [DONE] 记为中断。',
    '已发送响应头 → res.destroy()', '最后一块可能停在半条 JSON 里，继续拼错误事件会破坏协议。', '怎样区分用户停止和连接故障？',
    '先检查本轮 signal 是否取消。没有取消却没收到 [DONE]，按中断处理。', [183, 188],
    step('按阶段处理错误', server, 173, 193, '先排除客户端已经关闭，再决定返回错误响应还是断流。'),
    step('读取中断', api, 100, 106, '取消信号优先，其他读取异常和提前 EOF 都会标记为 interrupted。')),
  stop('retry', 'ui', 4, '恢复与重试', '重试与回滚', 'retry',
    '普通失败可以重新尝试。重做失败则保留之前成功的回答，让你还能接着问。', '仅对尚无正文的 429 做一次有上限的自动重试，其余情况区分取消、可重试和无效输入。',
    '429 → 等待 → 最多自动重试一次', '超时后无限重发，可能重复消耗额度。', '收到部分文字后会自动重试吗？',
    '不会。项目避免把两次生成的内容拼在一起。可以手动重新生成。', [314, 321],
    step('限流等待', chat, 309, 325, '等待超过 10 秒、已有正文或已经重试过时跳出。'),
    step('恢复界面', chat, 338, 369, '恢复旧答复或标记未加入上下文，清理渲染状态。')),
]

const speed = [
  stop('headers', 'server', 0, '发响应头', 'flushHeaders', 'headers',
    '响应头先告诉网页，接下来会有一串事件。此时未必已经有正文。', 'Node 先检查上游状态及媒体类型，再发送下游响应头。中间代理可能改变分块到达的时间。',
    'HTTP 200 → 等待正文', '把收到响应头的耗时当成首字耗时，数字会偏小。', '用了 SSE 为什么还可能整段出现？',
    '沿链路检查代理缓冲、前端读取和渲染策略。只看响应头定位不了哪一跳在等待。', [165, 170],
    step('先发头再转发', server, 165, 172, 'flushHeaders 只刷新当前 Node 响应头，其他代理有独立缓冲策略。')),
  stop('first', 'browser', 1, '首段正文', 'firstContentMs', 'first',
    '从发出问题开始，等到解析出第一段真正的文字再停表。', 'firstContentMs 用空值赋值，只在首次非空 delta 时记录。计时起点在调用 fetch 前。',
    '收到角色帧 → 首段时间仍未确定', '心跳、角色帧、响应头都不算首段正文。', '首段正文就是用户看到第一个字的时间吗？',
    '解析完文字后还有绘制。要了解读者等待多久，需要额外记录界面更新时间。', [94, 98],
    step('记录首段', api, 90, 99, '计时和 onDelta 紧挨着，尚未完成渲染。'),
    step('请求起点', api, 34, 39, '使用同一时钟获取经过时间。')),
  stop('render', 'ui', 2, '首次绘制', '绘制调度', 'paint',
    '等到下一帧再更新气泡，几段新文字就能一起显示。', 'requestAnimationFrame 控制刷新频率，结束时立即补画，避免最后一段留在缓冲里。',
    '先解析 → 排队 → 绘制', '每收到一个字就重绘整篇长回答，会增加页面工作量。', '切到其他会话还要画吗？',
    '先保存正文，等回来再画。这样后台会话不用逐帧更新界面。', [295, 302],
    step('安排绘制', chat, 292, 304, '已有待执行的回调时只追加文字。'),
    step('最后一帧', chat, 361, 369, '结束时取消排队的帧并立即更新。')),
  stop('usage', 'browser', 3, '记录用量', 'usage 与耗时', 'usage',
    '等结束标记到达，记下总耗时和模型最后一次报告的用量。', '保留最后一个非空 usage。elapsedMs 从请求起点算到 [DONE]，服务端和浏览器各有自己的计时口径。',
    '收到 [DONE] → 记录总耗时', '停止后没收到用量，填 0 会低估消耗。', '为什么有的回答拿不到用量？',
    '并非每个事件都带统计，提前断开可能错过最后的用量帧。缺失时显示未知。', [84, 92],
    step('保留用量', api, 81, 99, '先前的非空统计不会被后来的空值覆盖。'),
    step('显示指标', 'public/ui.mjs', 21, 37, '将指标附在它所属的气泡下。')),
  stop('cost', 'store', 4, '估算费用', 'Token 成本', 'cost',
    '输入、缓存命中的输入和输出价格可能不同。只知道总 token 数，还算不出准确费用。', '校验命中与未命中之和等于输入总数，再按项目快照的两组费率分别估算。',
    '计费分项不全 → 金额未知', '把重做前的调用从费用里删掉，会漏算一次真实请求。', '重新生成后，为什么总费用会增加？',
    '历史里的回答可以替换，已成功的两次调用却都产生了用量。费率是项目快照，最终以服务商账单为准。', [25, 29],
    step('分项计价', 'public/pricing.mjs', 13, 40, '从 usage 提取分项，缺少可靠依据时保留 null。'),
    step('累计统计', store, 107, 116, '先计入成功调用，再替换会话中的回答。')),
]

export const streamPaths: LessonPath[] = [
  { id: 'reply', title: '回答怎么出现', summary: '从第一个字节到聊天气泡', nodes: reply },
  { id: 'memory', title: '追问怎么记住', summary: '拆开下一轮的消息列表', nodes: memory },
  { id: 'cancel', title: '停止与断流', summary: '追踪取消，试试半路断开', nodes: cancel },
  { id: 'speed', title: '体验怎么衡量', summary: '首段、绘制、用量与成本', nodes: speed },
]
export const streamNodes = streamPaths.flatMap(p => p.nodes)
