import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = 'upgrade' | 'product' | 'cart'
const pages: readonly ExperimentStep<Action>[] = [
  { label: '打开商品页', action: 'product' },
  { label: '打开购物车', action: 'cart' },
]
const changed: readonly ExperimentStep<Action>[] = [{ label: '切到新接口', action: 'upgrade' }, ...pages]
const oldResponse = { name: '杯子', price: 29.9 }
const newResponse = { title: '杯子', priceInCents: 2990 }

function describe(actions: readonly Action[], adapter: boolean): ExperimentRows {
  let raw: typeof oldResponse | typeof newResponse = oldResponse
  const shown: Partial<Record<'product' | 'cart', string>> = {}
  for (const action of actions) {
    if (action === 'upgrade') {
      raw = newResponse
    } else if ('name' in raw) {
      shown[action] = raw.name + ' · ' + raw.price + ' 元'
    } else if (adapter || action === 'product') {
      const pageProduct = { name: raw.title, price: raw.priceInCents / 100 }
      shown[action] = pageProduct.name + ' · ' + pageProduct.price + ' 元'
    } else {
      shown[action] = '名称和价格缺失'
    }
  }
  return [
    ['接口字段', 'name' in raw ? 'name、price' : 'title、priceInCents'],
    ['商品页', shown.product ?? '尚未打开'],
    ['购物车', shown.cart ?? '尚未打开'],
  ]
}

export default function ProductAdapterExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="商品接口" steps={stage === 'initial' ? pages : changed} compareBy="购物车"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
