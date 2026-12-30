import { z } from 'zod'
import { verifications } from './activities.js'
import { cats, completeAlbum, counterModes, createCounters, eventLimit, replayAlbum, strategies } from './likeLab.js'

const counterMode = z.enum(counterModes)
const strategy = z.enum(strategies)

// One immutable sequence for both runs. Different orders cannot be submitted as a mode change.
export const counterPair = z.strictObject({
  id: z.literal('counter'), before: counterMode, current: counterMode,
  events: z.array(z.enum(['A', 'B'])).min(1).max(eventLimit),
})
export const albumPair = z.strictObject({
  id: z.literal('album'), before: strategy, current: strategy,
  events: z.array(z.enum(['like', 'A', 'B', 'reply'])).min(2).max(eventLimit).refine(completeAlbum),
})
export type LikePair = z.infer<typeof counterPair> | z.infer<typeof albumPair>

export function switchMode(pair: LikePair): LikePair {
  if (pair.id === 'counter') return { ...pair, before: pair.current,
    current: pair.current === '共用一个' ? '各自保存' : '共用一个' }
  return { ...pair, before: pair.current, current: pair.current === '回复时再看' ? '点击时记住' : '回复时再看' }
}

function inspect(pair: LikePair, when: 'before' | 'current') {
  if (pair.id === 'counter') {
    const hit = createCounters()
    const steps = pair.events.map(id => '赞' + cats[id])
    let counts: Record<'A' | 'B', number> = { ...verifications.counter.fixed }
    for (const id of pair.events) counts = hit(pair[when], id).counts
    return { counts, steps, reason: pair[when] === '共用一个'
      ? '两个按钮读写同一个 count，点任意一只，两边显示的数字都会涨。'
      : '两次调用 createCounter，各自保留一份 count，点谁就只改谁的数字。' }
  }
  const { counts, steps, sent, atReply, target } = replayAlbum(pair[when], pair.events)
  const reason = '请求发给' + cats[sent] + '，收到回复时正在看' + cats[atReply] + '。' +
    (pair[when] === '点击时记住' ? '回调使用点击时记住的对象' : '回调这时才读取 current') + '，所以赞加给了' + cats[target] + '。' +
    (sent === atReply && pair.before !== pair.current ? '两次指向同一只猫，这个顺序下两种写法结果相同。' : '')
  return { counts, steps, reason }
}

export function compareLikes(pair: LikePair) {
  const before = inspect(pair, 'before')
  const current = inspect(pair, 'current')
  const initial = verifications[pair.id].fixed
  const field = pair.id === 'counter' ? '计数器' : '读取对象'
  const change = pair.id === 'counter' ? 'counterMode' as const : 'strategy' as const
  const suggested = { change, label: field + ' ' + pair.current + ' → ' + switchMode(pair).current }
  const describe = (run: typeof current) => '阿橘 ' + run.counts.A + ' 赞 · 芝麻 ' + run.counts.B + ' 赞'
  const observed = pair.id === 'counter' && !pair.events.includes('A') ? 'A' : 'B'
  const result = cats[observed] + ' ' + current.counts[observed] + ' 赞'
  const same = pair.before === pair.current
  return {
    counts: current.counts, steps: current.steps,
    changes: same ? ['阿橘 +' + (current.counts.A - initial.A), '芝麻 +' + (current.counts.B - initial.B)]
      : [field + ' ' + pair.before + ' → ' + pair.current],
    fixed: [same ? field + '「' + pair.current + '」' : '初始阿橘 ' + initial.A + ' 赞、芝麻 ' + initial.B + ' 赞', current.steps.join(' → ')],
    before: same ? '阿橘 ' + initial.A + ' 赞 · 芝麻 ' + initial.B + ' 赞' : describe(before), current: describe(current), result,
    explanation: '本例中，' + current.reason + (same ? '还没有切换写法，先保持操作顺序不变做一次对照。' : ''),
    options: [suggested], suggested,
  }
}

export function likePredictions(pair: LikePair) {
  if (pair.id === 'album') return ['芝麻 8 赞', '芝麻 9 赞']
  const id = pair.events.includes('A') ? 'B' : 'A'
  return [pair.events.filter(event => event === id).length, pair.events.length].map(n => cats[id] + ' ' + n + ' 赞')
}
