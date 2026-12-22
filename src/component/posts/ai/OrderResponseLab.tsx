import { useState } from 'react'
import { Choices, Lab, Results } from '../js-core/Reading'
import styles from './Fullstack.module.css'

const scenarios = ['B 先返回', 'A 先返回', '再次选择待付款'] as const
type Scenario = typeof scenarios[number]
const orders = {
  A: '待付款',
  B: '已付款',
  A1: '待付款 · 旧结果',
  A2: '待付款 · 新结果',
}
const arrivals = {
  'B 先返回': ['B', 'A'],
  'A 先返回': ['A', 'B'],
  '再次选择待付款': ['B', 'A2', 'A1'],
} as const

export default function OrderResponseLab() {
  const [scenario, setScenario] = useState<Scenario>(scenarios[0])
  const returned = arrivals[scenario]
  const again = scenario === '再次选择待付款'
  const latest = again ? 'A2' : 'B'
  const last = returned[returned.length - 1]
  const describe = (id: keyof typeof orders) =>
    <>{id} · {orders[id]} <strong>{id === latest ? '（正确）' : '（已过期）'}</strong></>

  return <Lab title="模拟订单查询 · 哪次结果留在页面上？">
    <p>切换场景，对比最后两行，看看两种更新方式各自保留了哪次请求的结果。</p>
    <Choices label="场景" options={scenarios} value={scenario} onChange={setScenario} />
    <div className={styles.result}>
      <Results rows={[
        ['发出顺序', again ? 'A1 → B → A2' : 'A → B'],
        ['返回顺序', returned.join(' → ')],
        ['最后选中', again ? '待付款' : '已付款'],
        ['每次都更新列表', describe(last)],
        ['仅接受当前请求', describe(latest)],
      ]} />
    </div>
  </Lab>
}
