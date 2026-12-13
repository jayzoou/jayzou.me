import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Entry = 'admin' | 'support'
type Lookup = () => string
const steps: readonly ExperimentStep<Entry>[] = [
  { label: '在后台查杯子', action: 'admin' },
  { label: '在客服页查杯子', action: 'support' },
]

function describe(actions: readonly Entry[], mode: 'simple' | 'inline' | 'wrapped'): ExperimentRows {
  const display: Partial<Record<Entry, { result: string; time: string }>> = {}
  for (const entry of actions) {
    let simulatedTime = 0
    let logCount = 0
    let elapsed: number | undefined
    const readProduct = () => {
      simulatedTime += 120
      return '杯子'
    }
    const withLog = (read: Lookup) => () => {
      logCount++
      const product = read()
      logCount++
      return product
    }
    const withTiming = (read: Lookup) => () => {
      const start = simulatedTime
      const product = read()
      elapsed = simulatedTime - start
      return product
    }
    let product
    if (mode === 'inline') {
      logCount++
      const start = simulatedTime
      product = readProduct()
      elapsed = simulatedTime - start
      logCount++
    } else if (mode === 'wrapped') {
      product = withLog(entry === 'admin' ? withTiming(readProduct) : readProduct)()
    } else {
      product = readProduct()
    }
    const result = [product]
    if (logCount) result.push(logCount + ' 条日志')
    display[entry] = { result: result.join(' · '), time: elapsed === undefined ? '未计时' : elapsed + ' ms' }
  }
  const results: ExperimentRows = [['后台', display.admin?.result ?? '尚未查询'], ['客服页', display.support?.result ?? '尚未查询']]
  return mode === 'simple' ? results : [
    ...results, ['后台计时', display.admin?.time ?? '尚未查询'], ['客服页计时', display.support?.time ?? '尚未查询'],
  ]
}

export default function ProductDecoratorExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="商品查询记录" steps={steps} compareBy="客服页计时"
    before={actions => describe(actions, stage === 'initial' ? 'simple' : 'inline')}
    after={stage === 'compare' ? actions => describe(actions, 'wrapped') : undefined} />
}
