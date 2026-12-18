export const sourcePaths = {
  practice: 'src/component/posts/react-for-vue/Chat.tsx',
  home: 'src/component/chat/ChatWorkspace.tsx',
  session: 'src/lib/ai/useChatSession.ts',
  follow: 'src/lib/ai/useChatFollow.ts',
} as const

export type Source = keyof typeof sourcePaths
export type Mode = 'practice' | 'home'
export type Point = [label: string, anchor: string, note: string, file?: Source]
export type Snippet = {
  label: string
  note: string
  path: string
  revision: string
  line: number
  start: number
  rows: [text: string, color: string][][]
}

type TopicGuide<T> = {
  label: string
  chapter: number
  vue: string
  deep: string
  quiz: [string, string]
  practice: T[]
  home: T[]
}

// Markers must match exactly one source line. The build resolves their current line numbers.
export const topics = {
  draft: {
    label: '输入框', chapter: 3, vue: 'v-model → value + onChange',
    deep: 'ref 负责聚焦，state 负责显示。只改 input.current.value，下一次渲染仍会用草稿覆盖它。',
    quiz: ['删掉 onChange，只保留 value 会怎样？', '输入框会显示原来的值。输入事件发生了，React 却没有收到新草稿。'],
    practice: [
      ['输入', 'onChange={e => setDraft', '输入一个字，onChange 取出完整的新文本，交给 setDraft。'],
      ['存草稿', 'const [draft, setDraft]', '每个 Room 都有自己的 draft。输入只更新这个组件的状态。'],
      ['回显', 'value={draft}', '组件再次执行时，把最新草稿作为 value 交还给输入框。'],
    ],
    home: [
      ['输入', 'onChange={event => updateSession', '首页把文字写入会话的 draft 字段，其他字段通过展开运算符保留。'],
      ['读草稿', 'const input = session.draft', 'input 只是当前草稿的别名，页面无需再保存一份文字。'],
      ['回显', '<textarea ref={textarea}', '首页使用多行文本框。value 显示文字，textarea 这个 ref 用来操作 DOM。'],
    ],
  },
  send: {
    label: '发送问题', chapter: 3, vue: '@submit.prevent → onSubmit',
    deep: '把动作放在提交事件里。监听 draft 的 Effect 会把普通输入、恢复草稿和点击示例都误当成发送。',
    quiz: ['按回车和点发送会发两次吗？', '练习只在表单提交时调用 send。按钮和回车都走同一条路径。'],
    practice: [
      ['提交', 'send(draft)', '点击发送或按回车，把这次渲染读到的草稿交给 send。'],
      ['防重复', 'if (busy || !draft.trim())', '等待、生成中和纯空白输入都会被拦住。禁用按钮之外，提交函数也要判断。'],
      ['清空', "setDraft('')", '清空的是下一次渲染的输入框。已经交给 send 的文字不会跟着清空。'],
    ],
    home: [
      ['发请求', 'void sendMessage(question)', '需要请求模型时，首页把组装好的 question 交给 AI SDK。站内直达可以提前返回。'],
      ['表单', '<form ref={form}', '阻止浏览器默认刷新，再把 input 交给 submit。'],
      ['防重复', 'if (!ready || busy || resetting', '除了界面状态，首页还用 attempt.current 拦住尚未完成的提交。'],
    ],
  },
  question: {
    label: '我的气泡', chapter: 2, vue: '模板插值 → JSX 表达式',
    deep: '草稿可能已经被清空，问题气泡要读发送时保留下来的消息。稳定的 ID 让回复、重试和问题保持对应。',
    quiz: ['为什么继续输入时，上一条问题没有变？', '提交时已把文字存进这一轮的 question。输入框编辑的是下一条草稿。'],
    practice: [
      ['显示', '{current.question}', '花括号把当前问题的文本放进气泡。React 会把它作为普通文字显示。'],
      ['建一轮', 'const turn = { id: next.current++', '新一轮获得独立编号，问题去掉首尾空白后留在这一轮里。'],
      ['保留历史', 'setTurns(history => [...history.slice', '在最近两轮后追加新问题，最多保留三轮。'],
    ],
    home: [
      ['显示', 'className="chat-user-text"', '首页气泡显示从问题消息里取出的 questionText。'],
      ['取文字', 'const questionText = question.parts', '一条消息可以有多个部件，取出文字并用换行连接。'],
      ['标身份', 'data-chat-turn={question.id}', '每轮用 question.id 作 key。重新生成回复时，问题的身份仍然稳定。'],
    ],
  },
  status: {
    label: '按钮状态', chapter: 3, vue: 'computed → 渲染时计算',
    deep: '首页的 pending 和 SDK 的 status 可能不同步。读按钮代码时，把文案、能否点击、点击后做什么分开看。',
    quiz: ['草稿是空的，还能点停止吗？', '可以。空白检查限制发送，停止要在忙碌时可用。'],
    practice: [
      ['文案', 'const label = waiting', '等待首段时允许取消，收到片段后允许停止。空闲时才显示发送。'],
      ['阶段', 'return turn.received ?', '还没有片段时是 submitted。收到第一段后转为 streaming，停止或结束回到 ready。'],
      ['忙碌', "const busy = status !== 'ready'", '练习只有三个状态，busy 直接从 status 算出。'],
    ],
    home: [
      ['文案', 'const sendLabel = busy', '首页把等待和生成合并显示成停止生成。回到第 3 章可以亲手拆分。'],
      ['忙碌', 'const busy = !!session.pending', '任意一个条件成立，首页都会继续显示停止入口。'],
      ['按钮', 'className="chat-send"', '忙碌时用普通按钮，空闲时用提交按钮。无障碍名称和提示都读取 sendLabel。'],
    ],
  },
  stream: {
    label: '流式进度', chapter: 1, vue: '响应式累加 → 函数式更新',
    deep: '外部片段到达的速度和 React 渲染频率可以不同。读到最新状态再累加，和第一章的连加问题相同。',
    quiz: ['用了 useChat，还要自己拼一份 messages 吗？', '通常不需要。让 SDK 维护消息列表，组件只处理如何展示各个部件。'],
    practice: [
      ['收片段', 'setTurns(history => receive', '定时器模拟到达一个片段。函数式更新把最新的轮次列表交给 receive。'],
      ['加一段', 'received: last.received + 1', '只复制最后一轮，把已经收到的段数加一。原来的数组和对象保持不变。'],
      ['清理', 'return () => clearTimeout(timer)', '本轮更新、停止或组件卸载时，Effect 会清理旧计时器。'],
    ],
    home: [
      ['读消息', '= useChat<PortfolioMessage>', '首页从 useChat 读取 messages 和 status。接收网络流、合并消息由 SDK 处理。'],
      ['分轮次', 'const turns = chatTurns(displayed)', '先把问题和回复配成一轮，再交给界面逐轮显示。'],
      ['滚动跟随', "mode.current = remaining <= 2", 'useChatFollow 根据离底部的距离决定是否跟随。向上读历史时，新消息不会抢走位置。', 'follow'],
    ],
  },
  reply: {
    label: '阿橘的气泡', chapter: 2, vue: '插值与 v-if → JSX 条件渲染',
    deep: '练习按已收段数显示样本文字。首页按 message.parts 分派内容，一条回复可以同时包含文字和工具结果。',
    quiz: ['工具失败，为什么阿橘还能解释原因？', '工具结果和文字可以是不同部件。渲染失败卡片的同时，仍然可以显示文字回复。'],
    practice: [
      ['拼文字', 'const reply = current?.sample', '发送前显示欢迎语。收到回复后，只取已经到达的前几段，用 join 拼成一句话。'],
      ['等待', "waiting && '正在等第一段回复", '第一段还没到时，用一条等待提示填补空气泡。'],
      ['保留', 'current?.stopped && <small>', '停止后追加一行提示，已经收到的文字仍保留在上方。'],
    ],
    home: [
      ['分部件', 'message.parts.map((part, index)', '沿着每条消息的 parts 往下读。首页先显示文字，再把其他部件交给对应的卡片。'],
      ['渲染', '<StreamingMarkdown evidence=', '文字部件交给 StreamingMarkdown。生成中和结束后可以采用不同的渲染策略。'],
      ['跟随', 'useChatFollow(log, lastQuestionId)', '渲染内容和滚动跟随分开处理。下一步可点「流式进度」看跟随条件。'],
    ],
  },
  tool: {
    label: '工具卡片', chapter: 2, vue: 'v-if / v-else → 条件分支',
    deep: '工具失败和整轮断线要分开处理。这里模拟库存查询，首页的 ToolCard 实际展示站内推荐等工具结果。',
    quiz: ['只保留 text 分支会丢什么？', '工具结果、来源和可点的卡片都会消失。可以试试拿铁查询，分别点失败卡片和文字气泡。'],
    practice: [
      ['显示卡片', '查库存 · {failed ?', '根据 failed 显示库存或超时提示。点「查一下拿铁」再发送可以看到失败分支。'],
      ['显示时机', 'current && current.received > 0', '练习约定第一段到达时就展示工具结果。真实项目要读工具自己的状态。'],
      ['判定', 'const failed = current?.sample', '练习用固定样本重现超时，点卡片不会真的查询库存。'],
    ],
    home: [
      ['分派', ': <ToolCard key={index}', '首页把非文字部件交给 ToolCard，由它判断是否有可显示的工具结果。'],
      ['判类型', "map(({ part, index }) => part.type === 'text'", '在三元表达式里先判别 text。文字和工具由两个分支各自显示。'],
    ],
  },
  stop: {
    label: '取消与停止', chapter: 5, vue: '@click + 清理 → 事件 + Effect',
    deep: '停止要同时处理用户意图与清理。试试下方的迟到片段，检查旧回调能否改写气泡。',
    quiz: ['点了停止，能证明服务端已停止推理吗？', '不能。客户端只确认本地操作，还要继续检查服务端是否传递了取消信号。'],
    practice: [
      ['停止', 'stop()', '点击「取消等待」或「停止生成」都会调用 stop。停止按钮是普通按钮，不会提交新草稿。'],
      ['标记', 'stopped: true', '只给匹配当前 ID 的那一轮加上 stopped 标记，已经收到的段数保持不变。'],
      ['清理', 'return () => clearTimeout(timer)', '停止使 busy 变为 false，React 先清掉上一次 Effect 创建的定时器。'],
    ],
    home: [
      ['取消 SDK', 'void stop()', '首页点击停止时调用 SDK 提供的 stop，尝试中断本轮请求。'],
      ['记下意图', 'attempt.current.stopped = true', '先记住是谁主动停止，后续才能区分手动取消与意外断开。'],
      ['收尾', 'result.isAbort ?', 'onFinish 依据取消信号和本轮标记，区分 stopped 与 interrupted。'],
    ],
  },
  retry: {
    label: '重新生成', chapter: 4, vue: '复用问题，区分请求 ID',
    deep: '重试要先决定失败后保留什么。首页在重试前留一份快照，避免新请求失败时连旧答案也一起消失。',
    quiz: ['重试会把输入框里的新草稿发出去吗？', '不会。重试读取刚才那条问题，草稿仍属于下一次手动提交。'],
    practice: [
      ['重发', 'send(current.question)', '把刚才的问题再交给 send。下一轮会得到新的编号。'],
      ['新编号', 'const turn = { id: next.current++', '即使问题文字一样，请求编号也不同。旧片段仍然只属于原来那一轮。'],
    ],
    home: [
      ['重试', 'void regenerate({ messageId:', '首页用已有的问题 ID 调用 regenerate，让 SDK 重新生成对应的回复。'],
      ['快照', 'setRetrySnapshot(previous)', '等待新回复时保留上次的结果。'],
      ['恢复', 'const snapshot = issue && current.previous', '如果出错而且存在旧结果，就优先恢复它。'],
    ],
  },
  room: {
    label: '切换会话', chapter: 4, vue: 'v-show → hidden 保留实例',
    deep: 'A 和 B 各自调用 useLocalChat，两个定时器可以同时工作。首页使用另一种设计，通过 useChatSession 恢复当前会话。',
    quiz: ['从 A 切到 B，A 还会继续收到回复吗？', '会。这里只隐藏 A，它的组件和 Effect 仍在。切回 A 就能看到新增的文字。'],
    practice: [
      ['保留实例', '<Room key={room}', '两个 Room 都留在树里，稳定的 key 让草稿和消息分别属于 A、B。'],
      ['隐藏', 'hidden={!active}', '切换时只隐藏未选中的窗口。隐藏不会触发组件卸载。'],
      ['存草稿', 'const [draft, setDraft]', '每次挂载 Room 都获得一份独立状态。'],
    ],
    home: [
      ['会话', 'const { ready } = useChatSession', '首页把恢复、保存和离开页面时的停止逻辑交给 useChatSession。'],
      ['恢复', 'onSession(stored.session)', '恢复本地会话后再允许发送。这里读的是首页代码，练习本身不会保存草稿。', 'session'],
      ['离开', 'const interruptOnPageHide', '页面隐藏离开时先尝试保存当前会话，再停止请求。', 'session'],
    ],
  },
  late: {
    label: '迟到片段', chapter: 4, vue: '过期请求 → 核对轮次',
    deep: '先停止，再重新生成，随后模拟上一轮迟到。当前轮的 ID 已经变化，共同的接收函数会拒绝旧片段。',
    quiz: ['切到 B 之后，A 的第一轮也叫 1，会串到 B 吗？', '不会。回调拿到的是 A 的更新函数。只有在同一个会话内才需要继续比较轮次编号。'],
    practice: [
      ['守住边界', 'last.id !== id', '收到片段先核对轮次。ID 不同、已停止或已经完成，都直接返回原来的列表。'],
      ['重放', 'receive(turns, stopped.id)', '用原来停止的编号，再走一遍和计时器相同的接收逻辑。'],
      ['检查', 'result === turns', '如果返回原数组，就能确认这一次没有追加文字。'],
    ],
    home: [
      ['收尾', 'const current = attempt.current', '首页在 onFinish 里找正在收尾的尝试。这里展示的是收尾检查，底层流由 SDK 负责。'],
      ['检查', 'if (!current) return', '已经没有待处理的尝试时，首页会直接退出收尾函数。练习则在每次接收时核对轮次。'],
    ],
  },
} satisfies Record<string, TopicGuide<Point>>

export type Topic = keyof typeof topics
export type Selection = { topic: Topic; mode: Mode; step: number }
export type Guide = Record<Topic, TopicGuide<Snippet>>
