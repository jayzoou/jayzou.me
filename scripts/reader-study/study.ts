import { z } from 'zod'
import { arms, tasks, tools } from './tasks.ts'

export const limits = { main: 480, transfer: 120 }
export const obstacles = ['无', '找入口', '找出处', '搬运材料', '操作实验', '读结果', '解释限制', '换题应用', '服务故障', '不详'] as const
const group = z.strictObject({
  task: z.enum(Object.keys(tasks) as (keyof typeof tasks)[]),
  experience: z.enum(['初次接触', '有经验']),
  device: z.enum(['电脑', '手机']),
})
export type Group = z.infer<typeof group>
const assignment = group.extend({
  arm: z.enum(Object.keys(tools) as (keyof typeof tools)[]),
  variant: z.enum(['甲', '乙']),
})
export type Assignment = z.infer<typeof assignment>
const finish = z.enum(['作答', '退出', '超时'])
const stage = (max: number) => z.strictObject({
  seconds: z.int().min(0).max(max),
  end: finish,
}).refine(s => s.end === '超时' ? s.seconds === max : s.seconds < max)

export const record = assignment.extend({
  consent: z.literal(true),
  main: stage(limits.main),
  transfer: stage(limits.transfer).nullable(),
  checks: z.tuple([z.boolean(), z.boolean(), z.boolean()]),
  hint: z.boolean(),
  transferHint: z.boolean(),
  obstacle: z.enum(obstacles),
  copies: z.int().min(0).max(999),
  cost: z.number().min(0).max(100000).nullable(),
}).refine(r => arms(r.task).some(a => a === r.arm)
  && (r.main.end === '退出') === (r.transfer === null)
  && (r.main.end === '作答' || (!r.checks[0] && !r.checks[1]))
  && (r.transfer?.end === '作答' || !r.checks[2])
  && (r.transfer !== null || !r.transferHint))

export type Observation = z.infer<typeof record>
export type Stage = Observation['main']

// Codes refer to the observer's pre-registered environment sheet, never to a reader.
const code = z.int().min(1).max(9999)
export const setup = z.strictObject({
  build: code, models: code, generation: z.enum(['可用', '关闭', '故障']), round: code,
})
export type Setup = z.infer<typeof setup>
export const protocol = 'aju-study-v1'

export function sameGroup(a: Group, b: Group) {
  return a.task === b.task && a.device === b.device && a.experience === b.experience
}

// Within each stratum, draw each arm once per block. Reverse its variant in the next block.
function available(task: Group['task'], past: Assignment[]) {
  const options = arms(task)
  const n = options.length
  const pair = past.slice(past.length - past.length % (n * 2))
  const block = pair.length < n ? pair : pair.slice(n)
  return options.flatMap(arm => {
    if (block.some(r => r.arm === arm)) return []
    return (['甲', '乙'] as const)
      .filter(variant => !pair.some(r => r.arm === arm && r.variant === variant))
      .map(variant => ({ arm, variant }))
  })
}

export function allocate(rows: Observation[], g: Group): Assignment {
  const seats = available(g.task, rows.filter(r => sameGroup(r, g)))
  return { ...g, ...seats[Math.floor(Math.random() * seats.length)] }
}

export const notebook = z.strictObject({
  protocol: z.literal(protocol), setup, rows: z.array(record).max(5000),
}).refine(({ rows }) => {
  const groups = new Map<string, Assignment[]>()
  for (const row of rows) {
    const key = [row.task, row.device, row.experience].join('/')
    const past = groups.get(key) ?? []
    const seats = available(row.task, past)
    if (!seats.some(s => s.arm === row.arm && s.variant === row.variant)) return false
    past.push(row)
    groups.set(key, past)
  }
  return true
})

export function score(r: Observation) {
  const main = r.checks[0] && r.checks[1]
  const transfer = r.checks[2] && !r.transferHint
  const correct = main && r.checks[2]
  const independent = correct && !r.hint && !r.transferHint
  return { main, transfer, independent, prompted: correct && !independent }
}

function median(values: number[]) {
  if (!values.length) return null
  const sorted = values.toSorted((a, b) => a - b)
  const m = Math.floor(sorted.length / 2)
  return (sorted[m] + sorted[sorted.length - 1 - m]) / 2
}

function distribution(values: string[]) {
  const counts = new Map<string, number>()
  for (const item of values) counts.set(item, (counts.get(item) ?? 0) + 1)
  return Array.from(counts, ([name, n]) => name + ' × ' + n).join('、')
}

export function summarize(rows: Observation[]) {
  const scored = rows.map(score)
  const passed = rows.filter((_, i) => scored[i].independent)
  const elapsed = (r: Observation) => r.main.seconds + (r.transfer?.seconds ?? 0)
  const failures = rows.filter((_, i) => !scored[i].independent).map(r => {
    const failure = tasks[r.task].failure
    const stage = r.main.end !== '作答' ? '主任务' + r.main.end
      : r.transfer?.end !== '作答' ? '新题' + r.transfer?.end
      : !r.checks[0] ? failure[0] : !r.checks[1] ? failure[1]
      : !r.checks[2] ? failure[2] : '提示后完成'
    return r.variant + ' · ' + r.obstacle + ' · ' + stage
  })
  return {
    n: rows.length,
    main: scored.filter(s => s.main).length,
    independent: passed.length,
    prompted: scored.filter(s => s.prompted).length,
    transfer: scored.filter(s => s.transfer).length,
    exits: rows.filter(r => r.main.end === '退出' || r.transfer?.end === '退出').length,
    timeouts: rows.filter(r => r.main.end === '超时' || r.transfer?.end === '超时').length,
    seconds: median(rows.map(elapsed)), passedSeconds: median(passed.map(elapsed)),
    copies: median(rows.map(r => r.copies)), passedCopies: median(passed.map(r => r.copies)),
    unitCost: !passed.length || rows.some(r => r.cost === null) ? null
      : rows.reduce((sum, r) => sum + (r.cost ?? 0), 0) / passed.length,
    obstacles: distribution(rows.map(r => r.obstacle)), failures: distribution(failures),
  }
}
