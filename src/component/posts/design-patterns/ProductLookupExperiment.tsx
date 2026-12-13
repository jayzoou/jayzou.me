import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

const products = { cup: '杯子', plate: '盘子' }
type ProductId = keyof typeof products

const cups: readonly ExperimentStep<ProductId>[] = [
  { label: '在商品页查杯子', action: 'cup' },
  { label: '在购物车查杯子', action: 'cup' },
]
const changed: readonly ExperimentStep<ProductId>[] = [...cups, { label: '在商品页查盘子', action: 'plate' }]

function describe(actions: readonly ProductId[], useCache: boolean): ExperimentRows {
  const cache = new Map<ProductId, string>()
  let reads = 0
  let product = '尚未查询'
  let source = '等待查询'
  for (const id of actions) {
    const cached = cache.get(id)
    if (useCache && cached !== undefined) {
      product = cached
      source = '复用缓存'
    } else {
      product = products[id]
      reads++
      source = '读取商品库'
      if (useCache) cache.set(id, product)
    }
  }
  return [['当前商品', product], ['本次来源', source], ['累计读库次数', reads + ' 次']]
}

export default function ProductLookupExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="商品查询" steps={stage === 'initial' ? cups : changed} compareBy="累计读库次数"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
