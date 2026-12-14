import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = '登录' | '收藏' | '评论' | '关闭'
const first: readonly ExperimentStep<Action>[] = [
  { label: '点击登录', action: '登录' },
  { label: '关闭登录框', action: '关闭' },
]
const changed: readonly ExperimentStep<Action>[] = [
  ...first,
  { label: '收藏文章', action: '收藏' },
  { label: '关闭登录框', action: '关闭' },
  { label: '发表评论', action: '评论' },
]

function describe(actions: readonly Action[], reuse: boolean): ExperimentRows {
  const dialogs: { visible: boolean }[] = []
  const opened: number[] = []
  for (const action of actions) {
    if (action === '关闭') {
      for (const dialog of dialogs) dialog.visible = false
    } else {
      if (!reuse || !dialogs.length) dialogs.push({ visible: false })
      dialogs[dialogs.length - 1].visible = true
      opened.push(dialogs.length)
    }
  }
  return [
    ['创建数量', dialogs.length + ' 个'],
    ['历次打开的编号', opened.join(' → ') || '尚未打开'],
    ['当前可见', dialogs.filter(dialog => dialog.visible).length + ' 个'],
  ]
}

export default function LoginDialogExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="登录弹窗" steps={stage === 'initial' ? first : changed} compareBy="创建数量"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
