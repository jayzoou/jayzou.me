import Experiment, { type ExperimentRows, type ExperimentStage } from './Experiment'

const orders = ['订单 A', '订单 B', '订单 C']
const pages = [orders.slice(0, 2), orders.slice(2)]
const steps = [
  { label: '导出第一条', action: 'next' },
  { label: '导出第二条', action: 'next' },
  { label: '导出第三条', action: 'next' },
  { label: '再取一条，检查结束', action: 'next' },
]

function describe(count: number, mode: 'array' | 'inline' | 'iterator'): ExperimentRows {
  let reads = 0
  const readPage = (index: number) => {
    reads++
    return pages[index]
  }
  function* iterateOrders() {
    for (let index = 0; index < pages.length; index++) yield* readPage(index)
  }
  let page: string[] = []
  let pageNumber = 0
  let offset = 0
  function nextInExporter() {
    if (offset === page.length) {
      if (pageNumber === pages.length) return undefined
      page = readPage(pageNumber)
      pageNumber++
      offset = 0
    }
    return page[offset++]
  }
  const iterator = iterateOrders()
  const exported: string[] = []
  let latest = '尚未开始'
  for (let index = 0; index < count; index++) {
    const order = mode === 'array' ? orders[index]
      : mode === 'inline' ? nextInExporter() : iterator.next().value
    latest = order ?? '已导出完毕'
    if (order) exported.push(order)
  }
  const results: ExperimentRows = [['本次读取', latest], ['已导出', exported.join(' → ') || '暂无']]
  if (mode === 'array') return results
  const location = mode === 'inline' ? '导出页记页码和位置' : '迭代器记页码和位置'
  return [...results, ['已读取的批次', reads + ' 批'], ['谁负责换页', location]]
}

export default function NextItemExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="订单逐条导出" steps={steps} compareBy="谁负责换页"
    before={actions => describe(actions.length, stage === 'initial' ? 'array' : 'inline')}
    after={stage === 'compare' ? actions => describe(actions.length, 'iterator') : undefined} />
}
