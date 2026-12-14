import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = '小明关注' | '小红关注' | '取关' | '第一集' | '第二集'
const first: readonly ExperimentStep<Action>[] = [
  { label: '小明关注 Jay', action: '小明关注' },
  { label: '小红关注 Jay', action: '小红关注' },
  { label: '发布第一集', action: '第一集' },
]
const changed: readonly ExperimentStep<Action>[] = [
  ...first,
  { label: '小明取消关注', action: '取关' },
  { label: '发布第二集', action: '第二集' },
]

function describe(actions: readonly Action[], useSubscriptions: boolean): ExperimentRows {
  const ming: string[] = []
  const hong: string[] = []
  const notifyMing = (title: string) => ming.push(title)
  const notifyHong = (title: string) => hong.push(title)
  const followers = new Set<(title: string) => void>()
  for (const action of actions) {
    if (action === '小明关注') followers.add(notifyMing)
    else if (action === '小红关注') followers.add(notifyHong)
    else if (action === '取关') followers.delete(notifyMing)
    else if (useSubscriptions) {
      for (const notify of followers) notify(action)
    } else {
      notifyMing(action)
      notifyHong(action)
    }
  }
  return [
    ['当前粉丝', followers.size + ' 人'],
    ['小明收到', ming.join('、') || '暂无'],
    ['小红收到', hong.join('、') || '暂无'],
  ]
}

export default function VideoSubscriptionExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="视频通知" steps={stage === 'initial' ? first : changed} compareBy="小明收到"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
