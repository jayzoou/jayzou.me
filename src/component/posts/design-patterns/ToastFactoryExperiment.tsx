import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Action = '保存文章' | '保存失败' | '修改资料失败' | '上传头像失败'
const first: readonly ExperimentStep<Action>[] = [
  { label: '保存文章', action: '保存文章' },
  { label: '模拟保存失败', action: '保存失败' },
]
const changed: readonly ExperimentStep<Action>[] = [
  ...first,
  { label: '模拟修改资料失败', action: '修改资料失败' },
  { label: '模拟上传头像失败', action: '上传头像失败' },
]

function createToast(kind: 'success' | 'error', message: string) {
  return kind === 'success'
    ? { message, icon: '绿色对勾', duration: 3, closable: false }
    : { message, icon: '红色叉号', duration: 0, closable: true }
}

function describe(actions: readonly Action[], stage: ExperimentStage, shared: boolean): ExperimentRows {
  return actions.map(action => {
    const success = action === '保存文章'
    const message = success ? '文章已保存' : action
    const toast = shared ? createToast(success ? 'success' : 'error', message)
      : success ? { message, icon: '绿色对勾', duration: 3, closable: false }
      : { message, icon: '红色叉号', duration: 0, closable: stage !== 'initial' && action === '保存失败' }
    const behavior = toast.duration ? toast.duration + ' 秒后消失' : toast.closable ? '有关闭按钮' : '无关闭按钮'
    return [toast.message, toast.icon + ' · ' + behavior]
  })
}

export default function ToastFactoryExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="提示预览" steps={stage === 'initial' ? first : changed} compareBy="上传头像失败"
    before={actions => describe(actions, stage, false)}
    after={stage === 'compare' ? actions => describe(actions, stage, true) : undefined} />
}
