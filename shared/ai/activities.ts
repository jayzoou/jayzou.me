// Only audited, already rendered lessons may supply a chat action.
export const activities = [
  { id: 'likes', path: '/posts/js_core/', anchor: 'heading-9', capability: '对比两只猫的点赞计数器',
    sections: ['heading-3', 'heading-9'], terms: '点赞 按钮 数字 计数器 计数 count' },
  { id: 'loop', path: '/posts/js_core/', anchor: 'heading-15', capability: '切换 var 和 let 观察循环变量',
    sections: ['heading-15'], terms: '循环 打印 var let' },
] as const

/** Actions carry only a reference. Paths, initial values and controls are local to this release. */
export const verifications = {
  counter: {
    id: 'counter', revision: 1, path: activities[0].path, anchor: activities[0].anchor, labAnchor: 'like-counters',
    title: '点赞 · 共享计数', initial: { mode: '共用一个', events: ['A'] },
    fixed: { A: 0, B: 0 }, observe: ['A', 'B'],
    instruction: '从 0 重新计数，按相同顺序点赞。只换计数器，看两边各涨了多少。',
  },
  album: {
    id: 'album', revision: 1, path: activities[0].path, anchor: 'heading-23', labAnchor: 'like-album',
    title: '点赞 · 相册里的回复', initial: { mode: '回复时再看', events: ['like', 'B', 'reply'] },
    fixed: { A: 1, B: 8 }, observe: ['A', 'B', 'target'],
    instruction: '从相同的照片和赞数开始，按原顺序重放。只改在什么时候认准点赞对象。',
  },
  library: {
    id: 'library', revision: 2, view: 'number',
    path: '/posts/ai/rag-knowledge-base/', anchor: 'rag-number',
    title: '图书馆 · 核对引用',
    fixed: { grouped: false, wrong: false }, initial: { k: 2, omit: false, zero: false },
    observe: ['covered', 'cited', 'supported'],
    instruction: '先只改编号起点，看 [1] 指向哪一天。再把 K 调到 1，检查引用还能否打开。',
  },
  timeout: {
    id: 'timeout', revision: 1, view: 'probe',
    path: '/posts/ai/agent-loop-guardrails-mcp/', anchor: 'agent-cancel', related: 'heading-3',
    title: 'Agent · 超时与取消',
    fixed: { timeout: 300 }, initial: { cancel: false },
    observe: ['elapsed', 'result', 'canContinue'],
    instruction: '工具耗时 2 秒，超时 300 ms。只切换 100 ms 用户取消，看任务能否继续。',
  },
} as const
export type Verification = typeof verifications[keyof typeof verifications]
