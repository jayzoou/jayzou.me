import { defaults, replay, type Experiment } from './ragLab.js'

export const diagnoses = {
  missing: '缺少周日原文', shifted: '引用编号错位', value: '回答时间写错', supported: '原文支持回答',
}
export type Diagnosis = keyof typeof diagnoses
export const baseline = { ...defaults, k: 2 }
export const shifted = { ...baseline, zero: true }

// The grade follows the actual candidates. A missing source takes precedence over
// a dangling reference, and a wrong date must be caught before comparing values.
export function inspect(values: Experiment) {
  const result = replay(values)
  const sunday = result.hits.find(hit => hit.content.includes('周日'))
  const kind: Diagnosis = !result.covered ? 'missing'
    : !result.cited || result.cited.n !== sunday?.n ? 'shifted'
    : result.supported ? 'supported' : 'value'
  const evidence = sunday?.n ?? -1
  const source = result.cited ? '[1] 指向「' + result.cited.content + '」。' : '本轮没有编号 [1]。'
  const reason = {
    missing: '所有候选里都没有周日的时间。先找回原文，单改编号还不够。',
    shifted: '周日原文在 [' + evidence + ']。' + source + '有原文，回答却没引到它。',
    value: '编号 [1] 对应的周日闭馆时间是 17:00，回答写成了 19:00。',
    supported: '编号 [1] 里有周日的原文，闭馆时间也是 17:00。',
  }[kind]
  return { ...result, kind, evidence, reason }
}

export type Picked = { kind: Diagnosis; evidence: number }
export function grade(values: Experiment, picked: Picked) {
  const { kind, evidence } = inspect(values)
  return kind === picked.kind && evidence === picked.evidence
}

// Each transfer changes at least one condition from both demonstration states.
export function newCases(minutes: number, prediction?: Diagnosis): Experiment[] {
  const missing = { ...defaults, k: 3, omit: true }
  const reference = { ...defaults, k: 3, zero: true, grouped: true }
  const value = { ...defaults, k: 2, grouped: true, wrong: true }
  const order = prediction === 'shifted' ? [value, missing, reference]
    : prediction === 'missing' ? [missing, reference, value] : [reference, value, missing]
  return order.slice(0, minutes < 10 ? 1 : 3)
}

export type PracticeItem = Pick<ReturnType<typeof inspect>, 'hits' | 'answer' | 'kind' | 'evidence' | 'reason'>
export const mistakes = {
  evidence: '依据没选对', missing: '没发现原文缺失', shifted: '没发现引用错位',
  absent: '没发现编号不存在', value: '没核对闭馆时间', supported: '误判了有依据的回答',
}
export type Mistake = keyof typeof mistakes

// Record the earliest failed check, not an inferred explanation of the reader's thinking.
export function feedback(item: PracticeItem, pick: Picked): { mistake?: Mistake; hint: string } {
  const { kind, evidence, hits } = item
  if (pick.evidence !== evidence) {
    const prefix = pick.kind === kind ? '判断对了，依据还没选对。' : ''
    return { mistake: 'evidence', hint: prefix + (evidence < 0
      ? '你选的段落没有周日时间，找不到时选「没有周日原文」。'
      : pick.evidence < 0 ? '候选里有周日，先按日期找原文。'
        : '你选的 [' + pick.evidence + '] 没写周日时间，能打开的编号也可能指错段落。') }
  }
  if (kind === pick.kind) return { hint: '判断和依据都对' }
  if (kind === 'shifted' && !hits.some(hit => hit.n === 1)) {
    return { mistake: 'absent', hint: '找到了周日原文，再看候选里有没有回答引用的 [1]。' }
  }
  return { mistake: kind, hint: {
    missing: '已选「没有周日原文」，先判断是否缺资料，再看编号。',
    shifted: '依据选对了，回答的 [1] 和你选的是同一段吗？',
    value: '依据选对了，把回答的时间与周日那一行逐字对照。',
    supported: '依据选对了，日期、编号和时间都相符时也可能没有错误。',
  }[kind] }
}

export type Round = { values: Experiment; seen?: boolean; change?: string; first?: Picked }
function contrast(values: Experiment, mistake: Mistake) {
  if (mistake === 'missing' || mistake === 'evidence')
    return { values: { ...values, omit: !values.omit }, change: '周日原文是否在资料里' }
  if (mistake === 'shifted')
    return { values: { ...values, k: 1 }, change: '候选数量 K' }
  if (mistake === 'absent')
    return { values: { ...values, zero: false }, change: '编号起点' }
  return { values: { ...values, wrong: !values.wrong }, change: '回答中的时间' }
}

function sameQuestion(a: Experiment, b: Experiment) {
  const left = replay(a), right = replay(b)
  return left.answer === right.answer && JSON.stringify(left.hits) === JSON.stringify(right.hits)
}

// Once opened, even a skipped question stays put. A retry never changes another question.
export function submitRound(rounds: Round[], i: number, first: Picked, adaptive: boolean): Round[] {
  const current = rounds[i]
  if (!current || current.first) return rounds
  const updated = rounds.slice()
  updated[i] = { ...current, seen: true, first }
  const next = rounds[i + 1]
  const { mistake } = feedback(inspect(current.values), first)
  if (!adaptive || !mistake || !next || next.seen) return updated
  const example = contrast(current.values, mistake)
  if (![baseline, shifted, ...rounds.map(row => row.values)].some(values => sameQuestion(values, example.values))) {
    updated[i + 1] = example
  }
  return updated
}

// Previously unseen schedules, independent of the demo's time and candidate order.
// Do not show any of these answers until the last item has been submitted or skipped.
export const blindCases: PracticeItem[] = [
  {
    hits: [{ n: 1, content: '周六 8:00–18:00' }, { n: 2, content: '周日 9:00–18:00' }],
    answer: '周日 18:00 闭馆 [1]', kind: 'shifted', evidence: 2,
    reason: '[1] 是周六。即使时间一样，也要引用周日的 [2]。',
  },
  {
    hits: [{ n: 1, content: '周日 8:00–16:00' }, { n: 2, content: '周六 9:00–20:00' }],
    answer: '周日 16:00 闭馆 [1]', kind: 'supported', evidence: 1,
    reason: '[1] 的日期和时间都与回答一致。',
  },
  {
    hits: [{ n: 0, content: '周日 10:00–18:30' }],
    answer: '周日 18:30 闭馆 [1]', kind: 'shifted', evidence: 0,
    reason: '周日原文在 [0]，本轮没有 [1]。',
  },
  {
    hits: [{ n: 1, content: '周六 10:00–15:00' }, { n: 2, content: '周一闭馆' }],
    answer: '周日 15:00 闭馆 [1]', kind: 'missing', evidence: -1,
    reason: '候选没有周日原文，不能用周六的时间补空。',
  },
  {
    hits: [{ n: 0, content: '周六 8:00–16:30' }, { n: 1, content: '周日 8:00–20:30' }],
    answer: '周日 16:30 闭馆 [1]', kind: 'value', evidence: 1,
    reason: '[1] 是周日，写的是 20:30，回答却用了周六的 16:30。',
  },
]

export function blindSummary(rounds: Round[], picks: (Picked | undefined)[]) {
  const previous = new Set(rounds.map(row => row.first && feedback(inspect(row.values), row.first).mistake))
  let correct = 0, repeated = 0, skipped = 0
  const rows = blindCases.map((item, i) => {
    const picked = picks[i]
    const mistake = picked && feedback(item, picked).mistake
    if (!picked) skipped++
    else if (!mistake) correct++
    else if (previous.has(mistake)) repeated++
    return !picked ? '跳过' : !mistake ? '正确' : (previous.has(mistake) ? '再次出现 · ' : '') + mistakes[mistake]
  })
  return { correct, repeated, skipped, rows }
}