import type { LabId } from './course'

type Material = {
  intro: string
  instruction: string
  hints: [string, string]
  principle: string
  explanation: string
  example: string
  source: string
  url: string
  question: string
  options: [string, string][]
  answer: number
}

const coach = '给面试教练接入 Vercel AI SDK'
const sdk = '/posts/ai/llm-sse-to-ai-sdk/#heading-6'

export const content: Record<LabId, Material> = {
  chunks: {
    intro: '顾客问汽水还有吗。接口传来了「还」「有」「货」，屏幕上却只剩一个「货」。问题出在哪一次写入？',
    instruction: '先试中间那行写法，再把三个字拆成两批。',
    hints: ['同一批里，第二次循环读到的 text 是什么？', '把「还」放到第一批，看看第二批的两次更新是不是都从「还」开始。'],
    principle: '同一批更新，可以接着上一项算',
    explanation: '这里每次点击对应一次回调。回调里的 text 来自那次渲染，调用 setText 后它仍是原值。初始值为空时，连续三次用 text 拼接，排队的就是「还」「有」「货」三次替换。改成更新函数，队列会把前一项的结果交给下一项，依次得到「还」「还有」「还有货」。',
    example: 'for (const part of parts) {\n  setText(t => t + part)\n}',
    source: '会 Vue，怎么写 React？', url: '/posts/frontend/react-for-vue/',
    question: '气泡里已经有「请」。下一次回调连续收到「稍」「等」，循环里写的是 setText(text + part)。最终显示什么？',
    options: [['请稍等', '只有接着队列里的最新结果追加，才能保留「稍」。'], ['请等', '两次都读到「请」，第二次把「请稍」替换成了「请等」。'], ['等', '回调开始时已经有「请」。这里拼接了旧值，并非直接替换成 part。']],
    answer: 1,
  },
  stream: {
    intro: '你告诉 AI 自己的代号是青梧。它回了「你好青梧」，连接随即断开。接着问「我的代号是什么」，模型能看到上一轮吗？',
    instruction: '让连接断在最后一个字后，再对照正常结束时的消息。',
    hints: ['最后一个字和流的结束标记，分别在哪一步出现？', '比较两次追问的 messages，找一找「记住，我的代号是青梧」。'],
    principle: '气泡和历史，分开更新',
    explanation: '这个手写 SSE 示例收到正文就更新气泡，只有收到 [DONE] 且正文非空，才把整轮问答放入历史。断在「梧」后，追问时只发新问题。正常结束后，会发原问题、上一条答复和新问题，共三条。这是示例应用自己的约定。SSE 负责传输事件，并不规定何时保存。',
    example: 'if (done && text) history.push(question, reply)\nconst messages = [...history, followUp]',
    source: '徒手实现 LLM 流式对话', url: '/posts/ai/llm-sse-streaming-chat/',
    question: '换一轮，收到「上海」后用户点了停止，没有收到 [DONE]。按本例的规则，追问会带上哪一部分？',
    options: [['带上原问题，去掉答复', '这里按完整问答成对提交，原问题也不会单独保留。'], ['带上原问题和「上海」', '这两个字可能就是完整答案，但结束标记还没有到。'], ['这轮都不带，只发新问题', '两条消息一起留在本轮的临时状态里，没有进入历史。']],
    answer: 2,
  },
  'lost-ack': {
    intro: '换到面试教练。答复已经显示完整，保存确认却迟迟没来。用户刷新页面，这条答复还在吗？',
    instruction: '分别在写入前、写入后断开。每次都刷新历史，对照结果。',
    hints: ['留意浏览器的“没有收到保存确认”和服务端的记录。', '先试「回执丢失」。刷新后检查 v5 里到底是谁的答复。'],
    principle: '保存回执能证明什么？',
    explanation: '面试教练示例在服务端写入成功后才发送回执。写入前停止，刷新只读到 v4 的原有历史。写入后丢了回执，刷新能从 v5 读到 A 的答复。此时盲目重发有重复提交的风险。界面可以显示「待确认」，再用本次操作的标识核对服务端记录。',
    example: '显示答复 → 提交成功 → 发送回执\n       ↑ 断在这里，历史仍是 v4\n                  ↑ 断在这里，历史已是 v5',
    source: coach, url: sdk,
    question: '提交 R17 超时了。重读时版本从 4 变成了 5，却没看到操作标识。下一步该做什么？',
    options: [['按 R17 查提交结果', '另一个页面也能写出 v5。要确认自己的写入，得把结果对应到 R17。'], ['显示保存成功', '版本变大只能说明有过写入，还不知道是谁提交的。'], ['立即发起一次新提交', '先试一次「回执丢失」。已经写进历史的内容可能被重复提交。']],
    answer: 0,
  },
  conflict: {
    intro: '你在两个标签页打开同一场面试。A 和 B 都读到了 v4，又分别生成了不同的答复。两次保存都返回成功，能保证两条都在吗？',
    instruction: '提交两份答复，切换提交顺序，再关掉版本检查试一次。',
    hints: ['两个标签页提交时，都以为当前版本是多少？', '如果 A 已经把版本更新到 5，B 的写入条件 revision = 4 还能成立吗？'],
    principle: '在写入的同时检查版本',
    explanation: '本例把版本条件放进同一次数据库更新。先到的请求把 v4 写成 v5，后到的请求匹配不到 v4，收到 stale_chat。若关掉检查，两个页面都会把自己计算的 v5 写回，后写入的会覆盖前一份。遇到冲突，先保留草稿，重新读取，再让用户确认如何合并。',
    example: 'UPDATE chats\nSET history = :next, revision = revision + 1\nWHERE id = :id AND revision = :expected\n-- 本例中更新 0 行表示版本冲突',
    source: coach, url: sdk,
    question: 'B 先提交成功。A 收到 stale_chat，手上还留着从 v4 编辑的草稿。应该怎么处理？',
    options: [['把 A 的版本号改成 5，原样重发', '这样虽然可能满足条件，却会把未合并 B 内容的旧草稿写回去。'], ['保留 A 的草稿，读取最新历史再核对', '先合并 B 的更新，再基于新版本提交，才能保护两边的内容。'], ['看到 v5 就告诉 A 保存成功', '本次 v5 来自 B。版本号不能代替 A 的操作标识。']],
    answer: 1,
  },
}
