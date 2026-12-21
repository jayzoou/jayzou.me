import { generate, trainBlocks } from './continuation.ts'
import { exampleProgram, orders, runOrder, type ShippingProgram } from './shipping.ts'

const fields = ['金额', '件数', '积分']
export const conditions = ['满', '超过']
const amounts = ['10', '20', '30', '50']
const tokens = [...fields, ...conditions, ...amounts, '：', 'return', '>=', '>', ';']

export function practiceCode() {
  const rows = []
  for (const field of fields) for (const term of conditions) for (const amount of amounts) {
    if (field === '金额' && amount === '20') continue
    rows.push([field, term, amount, '：', 'return', field, term === '满' ? '>=' : '>', amount, ';'])
  }
  return rows
}

export function trainCode() {
  const history: Float64Array[] = []
  trainBlocks(tokens, practiceCode(), 4, w => history.push(w))
  return history
}

export function completeRule(w: Float64Array, term: string, field = '金额', value = '20', colon = true) {
  const question = [field, term, value]
  if (colon) question.push('：')
  const frames = generate(w, question, tokens)
  const opening = ['return', ';'].map(token => ({ token, p: frames[0].probabilities[tokens.indexOf(token)] }))
  const words = frames.map(f => f.word)
  const chances = frames[3] ? amounts.map(amount => ({ amount, p: frames[3].probabilities[tokens.indexOf(amount)] })) : []
  return { words, chances, frames, opening }
}

// Replace only the prefix. The model still scores all 14 tokens.
export function probeNumber(w: Float64Array, term: string, symbol: string) {
  const [frame] = generate(w, ['金额', term, '20', '：', 'return', '金额', symbol], tokens)
  return { word: frame.word, twenty: frame.probabilities[tokens.indexOf('20')], fifty: frame.probabilities[tokens.indexOf('50')] }
}

// Price the member's frozen fish from the shop rule independently of either fix.
export function memberOrder(amount: number) {
  return { amount, member: true, frozen: true, expected: amount < 20 ? 11 : 5 }
}

export const extraOrder = memberOrder(19)

// Accept only the specific form used for the member discount. The page
// never evaluates source text. The other shop rules are supplied separately.
export function checkOrders(words: string[], receipts = orders) {
  const [start, field, op, amount, end] = words
  if (words.length !== 5 || start !== 'return' || field !== '金额' ||
    op !== '>=' || !amounts.includes(amount) || end !== ';') return null
  const program: ShippingProgram = { ...exampleProgram, limits: [Number(amount), exampleProgram.limits[1]] }
  return receipts.map(order => ({ ...order, actual: runOrder(program, order).total }))
}
