import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = 'upload' | 'close'
const first: ExperimentStep<Action> = { label: '完成第一次上传', action: 'upload' }
const changed: readonly ExperimentStep<Action>[] = [
  first,
  { label: '关闭文件列表', action: 'close' },
  { label: '完成第二次上传', action: 'upload' },
]

function describe(actions: readonly Action[], mode: 'initial' | 'direct' | 'event-center'): ExperimentRows {
  const eventCenter = mode === 'event-center'
  let listOpen = true
  let uploads = 0
  let refreshes = 0
  let notices = 0
  const refresh = () => { refreshes++ }
  const notify = () => { notices++ }
  const subscribers = new Set([refresh, notify])
  for (const action of actions) {
    if (action === 'close') {
      listOpen = false
      subscribers.delete(refresh)
    } else {
      uploads++
      if (eventCenter) {
        for (const handler of subscribers) handler()
      } else {
        if (listOpen) refresh()
        notify()
      }
    }
  }
  const last = actions[actions.length - 1]
  const message = last === 'upload' && !listOpen
    ? eventCenter ? '列表在关闭时取消订阅' : '上传工具检查列表状态'
    : listOpen ? '文件列表已打开' : eventCenter ? '文件列表取消订阅' : '文件列表已关闭'
  const counts: ExperimentRows = [['上传完成', uploads + ' 次'], ['列表刷新', refreshes + ' 次'], ['显示提示', notices + ' 次']]
  return mode === 'initial' ? counts : [...counts, ['谁管列表关闭', message]]
}

export default function UploadEventExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="上传通知" steps={stage === 'initial' ? [first] : changed} compareBy="谁管列表关闭"
    before={actions => describe(actions, stage === 'initial' ? 'initial' : 'direct')}
    after={stage === 'compare' ? actions => describe(actions, 'event-center') : undefined} />
}
