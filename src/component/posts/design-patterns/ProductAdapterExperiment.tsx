import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = 'upgrade' | 'product' | 'cart'
const pages: readonly ExperimentStep<Action>[] = [
  { label: '打开商品页', action: 'product' },
  { label: '打开购物车', action: 'cart' },
]
const changed: readonly ExperimentStep<Action>[] = [{ label: '切到新接口', action: 'upgrade' }, ...pages]
const oldResponse = { name: '杯子' }
const newResponse = { title: '杯子' }

function describe(actions: readonly Action[], adapter: boolean): ExperimentRows {
  let raw: typeof oldResponse | typeof newResponse = oldResponse
  const shown: Partial<Record<'product' | 'cart', string>> = {}
  for (const action of actions) {
    if (action === 'upgrade') {
      raw = newResponse
    } else if ('name' in raw) {
      shown[action] = raw.name
    } else if (adapter) {
      const pageProduct = { name: raw.title }
      shown[action] = pageProduct.name
    } else {
      shown[action] = action === 'product' ? raw.title : '名称缺失'
    }
  }
  return [
    ['接口字段', 'name' in raw ? 'name' : 'title'],
    ['商品页', shown.product ?? '尚未打开'],
    ['购物车', shown.cart ?? '尚未打开'],
  ]
}

export default function ProductAdapterExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="商品接口" steps={stage === 'initial' ? pages : changed} compareBy="购物车"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
