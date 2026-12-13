import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Delivery = 'standard' | 'express' | 'pickup'
type Order = { subtotal: number; weight: number; delivery: Delivery }
type Bill = { fee: number; total: number }

const initial: readonly ExperimentStep<Order>[] = [
  { label: '结算 80 元普通配送', action: { subtotal: 80, weight: 2, delivery: 'standard' } },
  { label: '结算 80 元加急配送', action: { subtotal: 80, weight: 2, delivery: 'express' } },
]
const changed: readonly ExperimentStep<Order>[] = [
  { label: '结算 120 元普通配送', action: { subtotal: 120, weight: 2, delivery: 'standard' } },
  initial[1],
  { label: '结算 80 元到店自提', action: { subtotal: 80, weight: 2, delivery: 'pickup' } },
]

function initialCheckout(order: Order): Bill {
  const fee = order.delivery === 'standard' ? 6 : 12
  return { fee, total: order.subtotal + fee }
}

function checkoutWithBranches(order: Order): Bill {
  let fee = 0
  if (order.delivery === 'standard') fee = order.subtotal >= 100 ? 0 : 6
  if (order.delivery === 'express') fee = 12 + 4 * Math.max(0, order.weight - 1)
  return { fee, total: order.subtotal + fee }
}

const shippingRules: Record<Delivery, (order: Order) => number> = {
  standard: order => order.subtotal >= 100 ? 0 : 6,
  express: order => 12 + 4 * Math.max(0, order.weight - 1),
  pickup: () => 0,
}

function checkoutWithStrategy(order: Order): Bill {
  const fee = shippingRules[order.delivery](order)
  return { fee, total: order.subtotal + fee }
}

function observations(orders: readonly Order[], checkout: (order: Order) => Bill, location?: string): ExperimentRows {
  const order = orders[orders.length - 1]
  if (!order) return [['账单', '等待结算']]
  const { fee, total } = checkout(order)
  const amounts: ExperimentRows = [['商品小计', order.subtotal + ' 元'], ['运费', fee + ' 元'], ['应付总额', total + ' 元']]
  return location ? [...amounts, ['改加急费要动哪里', location]] : amounts
}

export default function ShippingExperiment({ stage }: { stage: ExperimentStage }) {
  const checkout = stage === 'initial' ? initialCheckout : checkoutWithBranches
  return <Experiment label="配送账单" steps={stage === 'initial' ? initial : changed} compareBy="改加急费要动哪里"
    before={orders => observations(orders, checkout, stage === 'initial' ? undefined : '结账函数的加急分支')}
    after={stage === 'compare' ? orders => observations(orders, checkoutWithStrategy, '加急配送规则') : undefined} />
}
