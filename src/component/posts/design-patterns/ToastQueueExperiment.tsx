import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = 'header' | 'body' | 'show'
const messages = { header: '设置已保存', body: '正文已保存' }
const sends: readonly ExperimentStep<Action>[] = [
  { label: '先从正文发提示', action: 'body' },
  { label: '再从页头发提示', action: 'header' },
]
const changed: readonly ExperimentStep<Action>[] = [
  ...sends,
  { label: '显示第一条提示', action: 'show' },
  { label: '显示第二条提示', action: 'show' },
]

function describe(actions: readonly Action[], shared: boolean): ExperimentRows {
  const header: string[] = []
  const body: string[] = []
  const common: string[] = []
  const shown: string[] = []
  for (const action of actions) {
    if (action === 'show') {
      const message = shared ? common.shift() : header.shift() ?? body.shift()
      if (message) shown.push(message)
    } else {
      const queue = shared ? common : action === 'header' ? header : body
      queue.push(messages[action])
    }
  }
  const pending = (items: string[]) => items.join(' → ') || '空队列'
  const display: ExperimentRows = [['已显示顺序', shown.join(' → ') || '尚未显示']]
  return shared
    ? [...display, ['共用队列', pending(common)]]
    : [...display, ['页头队列', pending(header)], ['正文队列', pending(body)]]
}

export default function ToastQueueExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="提示队列" steps={stage === 'initial' ? sends : changed} compareBy="已显示顺序"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
