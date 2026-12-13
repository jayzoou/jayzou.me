import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = 'editor' | 'settings' | 'update'
type Toast = { message: string; duration: number }

const saves: readonly ExperimentStep<Action>[] = [
  { label: '在编辑页保存', action: 'editor' },
  { label: '在设置页保存', action: 'settings' },
]
const changed: readonly ExperimentStep<Action>[] = [{ label: '把提示默认值改成 3 秒', action: 'update' }, ...saves]

function describe(actions: readonly Action[], shared: boolean): ExperimentRows {
  let duration = 2
  const shown: Partial<Record<'editor' | 'settings', Toast>> = {}
  const createToast = (): Toast => ({ message: '保存成功', duration })
  for (const action of actions) {
    if (action === 'update') {
      duration = 3
    } else if (shared) {
      shown[action] = createToast()
    } else {
      shown[action] = { message: '保存成功', duration: action === 'editor' ? duration : 2 }
    }
  }
  const text = (toast?: Toast) => toast ? toast.duration + ' 秒' : '尚未保存'
  return [
    ['编辑页提示时长', text(shown.editor)], ['设置页提示时长', text(shown.settings)],
    ['默认值设置', duration === 2 ? '初始为 2 秒' : shared ? '已修改工厂的默认值' : '已修改编辑页的默认值'],
  ]
}

export default function ToastFactoryExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="提示预览" steps={stage === 'initial' ? saves : changed} compareBy="设置页提示时长"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}
