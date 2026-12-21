import { generate, trainBlocks } from './continuation.ts'
import { checkOrders, extraOrder } from './codeLesson.ts'
import { exampleProgram, orders, runOrder } from './shipping.ts'

// Another 14-token model. Its two input formats refer only to the frozen
// order at the exact member threshold. No general interpreter is involved.
const tokens = ['会员', '10', '20', '30', '实收5', '实收11', '讲讲', '跑跑', '不改', '店规', '按会员门槛算', '试算', '改成', '。']
const member = orders[1]
const price = String(member.amount)
const rule = '20'

function example(n: string, task: string, run: boolean) {
  return ['会员', n, task, ...(run ? ['试算', '会员', n, '。'] : ['按会员门槛算', '。'])]
}

export function demonstrations(reverse: boolean) {
  return ['10', '30'].flatMap(n => [
    example(n, '讲讲', reverse), example(n, '跑跑', !reverse),
    ['店规', n, '实收11', '改成', n, '。'], ['店规', n, '实收5', '不改', '。'],
  ])
}

export function trainAssistant() {
  const base = trainBlocks(tokens, ['10', '20', '30'].flatMap(n => [
    example(n, '讲讲', false), example(n, '跑跑', false), example(n, '试算', true),
  ]), 3)
  function tune(reverse: boolean) {
    const history: Float64Array[] = []
    trainBlocks(tokens, demonstrations(reverse), 3, w => history.push(w), base)
    return history
  }
  return { assistant: tune(false), swapped: tune(true) }
}

export function request(w: Float64Array, task: '讲讲' | '跑跑') {
  const frames = generate(w, ['会员', price, task], tokens)
  return { text: frames.map(f => f.word).join(''), probability: frames[0].probabilities[tokens.indexOf('试算')] }
}

function message(actual: number) {
  return ['店规', rule, '实收' + actual]
}

export function followUp(w: Float64Array, actual: number) {
  const input = message(actual)
  if (!tokens.includes(input[2])) return ''
  return generate(w, input, tokens).map(f => f.word).join('')
}

export function applyProposal(draft: string[], response: string) {
  const patch = /^改成(10|20|30)。$/.exec(response)
  if (!patch) return null
  return draft.map((t, i) => i === 3 ? patch[1] : t)
}

// Compare the first article's operator error, the generated draft and a valid
// order below the threshold. Only the shop sees the condition and the amount.
export function compareReceipts(w: Float64Array, draft: string[]) {
  const cases = [
    { order: member, line: ['return', '金额', '>', rule, ';'] },
    { order: member, line: draft },
    { order: extraOrder, line: ['return', '金额', '>=', rule, ';'] },
  ]
  return cases.map(({ order, line }) => {
    const strict = line[2] === '>'
    const bill = (limit: string) => runOrder({
      ...exampleProgram, strict, limits: [Number(limit), exampleProgram.limits[1]],
    }, order).total
    const actual = bill(line[3])
    const response = followUp(w, actual)
    const revised = applyProposal(line, response) ?? line
    return {
      order, operator: strict ? '>' : '≥', limit: line[3], actual, input: message(actual), response,
      newLimit: revised[3], after: bill(revised[3]),
    }
  })
}

type Entry = { who: '模型' | '软件'; text: string }
export type RunState = {
  draft: string[]
  log: Entry[]
  next: 'run' | 'return' | 'write' | 'test' | 'stop'
  total?: number
  passed?: number
}

export function begin(w: Float64Array, draft: string[]): RunState {
  return { draft, next: 'run', log: [{ who: '模型', text: request(w, '跑跑').text }] }
}

// Each transition does just one job. Until 'return' the host alone knows
// the bill. A denied write never changes the draft or runs the next test.
export function advance(state: RunState, w: Float64Array, writable: boolean): RunState {
  const { draft, next, log, total } = state
  const last = log[log.length - 1].text
  function add(who: Entry['who'], text: string, step: RunState['next']): RunState {
    return { ...state, next: step, log: [...log, { who, text }] }
  }
  switch (next) {
    case 'run': {
      if (last !== '试算会员' + price + '。') return add('软件', '没有匹配这张小票的请求。', 'stop')
      const receipt = checkOrders(draft, [member])?.[0]
      if (!receipt) return add('软件', '读不懂这行程序，停下。', 'stop')
      return { ...add('软件', '试算一次，实收 ' + receipt.actual + ' 元。', 'return'), total: receipt.actual }
    }
    case 'return': {
      const text = followUp(w, Number(total))
      if (!text) return add('软件', '无法读取小票。', 'stop')
      return add('模型', text, text === '不改。' || state.passed !== undefined ? 'stop' : 'write')
    }
    case 'write': {
      if (!writable) return add('软件', '只读，拒绝修改。没有复测。', 'stop')
      const revised = applyProposal(draft, last)
      if (!revised) return add('软件', '请求格式有误，停下。', 'stop')
      return { ...add('软件', '已把 ' + draft[3] + ' 改成 ' + revised[3] + '。', 'test'), draft: revised }
    }
    case 'test': {
      const receipts = checkOrders(draft)
      if (!receipts) return add('软件', '没法复测，停下。', 'stop')
      const actual = receipts[1].actual
      const passed = receipts.filter(r => r.actual === r.expected).length
      return { ...add('软件', '通过 ' + passed + ' / 4，会员实收 ' + actual + ' 元。', 'return'), total: actual, passed }
    }
    case 'stop': return state
  }
}
