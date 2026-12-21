// A small, closed set of instructions. Never evaluate text entered in the page.
export type ShippingProgram = {
  name: '门槛' | '免邮金额'
  limits: [number, number]
  compareWith: 'variable' | 20 | 30
  strict: boolean
  cold: number
  add: '冷链费' | '金额' | '5'
}

export const exampleProgram: ShippingProgram = {
  name: '门槛', limits: [20, 30], compareWith: 'variable', strict: false, cold: 5, add: '冷链费',
}

// One shop rule changes at a time. These expected receipts are worked out by
// hand, independently of the reader's program and the interpreter below.
export const orders = [
  { amount: 30, member: false, frozen: false, expected: 0 },
  { amount: 20, member: true, frozen: true, expected: 5 },
  { amount: 20, member: false, frozen: true, expected: 11 },
  { amount: 31, member: false, frozen: true, expected: 5 },
]

export const revisions = [
  { label: '原店规', member: 20, cold: 5, strict: false, line: 0, totals: orders.map(o => o.expected) },
  { label: '会员 25 元', member: 25, cold: 5, strict: false, line: 1, totals: [0, 11, 11, 5] },
  { label: '冷链 8 元', member: 20, cold: 8, strict: false, line: 3, totals: [0, 8, 14, 8] },
  { label: '改成超过', member: 20, cold: 5, strict: true, line: 2, totals: [6, 11, 11, 5] },
] as const

export function runOrder(program: ShippingProgram, { amount, member, frozen }: { amount: number; member: boolean; frozen: boolean }) {
  const limit = program.limits[member ? 0 : 1]
  const threshold = program.compareWith === 'variable' ? limit : program.compareWith
  const free = program.strict ? amount > threshold : amount >= threshold
  const shipping = free ? 0 : 6
  const cold = frozen ? program.cold : 0
  const added = program.add === '冷链费' ? cold : program.add === '金额' ? amount : 5
  return { limit, threshold, shipping, cold, added, total: shipping + added }
}
