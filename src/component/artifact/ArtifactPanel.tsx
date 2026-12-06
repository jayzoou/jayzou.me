import { Component, lazy, Suspense, useState } from 'react'
import type { ReactNode } from 'react'
import type { Artifact } from '../../../shared/ai/contracts'
import type { DemoDraft } from '../../lib/ai/chatSession'
import { useModalDialog } from '../../lib/useModalDialog'

const SandboxRuntime = lazy(() => import('./SandboxRuntime'))
class SandboxBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <p role="alert">预览加载失败。可返回源码继续编辑，或稍后重新打开页面。</p> : this.props.children }
}

const ArtifactPanel = ({ artifact, draft, onDraftChange, onClose, trigger }: {
  artifact: Artifact; draft?: DemoDraft; onDraftChange: (draft?: DemoDraft) => void; onClose: () => void; trigger: HTMLElement
}) => {
  const dialog = useModalDialog(trigger)
  const [run, setRun] = useState(false)
  const files = draft ?? artifact.files
  return <dialog className="artifact-dialog" ref={dialog} aria-label={artifact.title}
    onCancel={event => { event.preventDefault(); onClose() }} onClick={event => {
      if (event.target !== event.currentTarget) return
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right) onClose()
    }}>
    <div className="artifact-heading"><div><strong>{artifact.title}</strong><p>预设示例 · 在独立沙盒中运行</p></div><button type="button" autoFocus onClick={onClose} aria-label="关闭 Demo">关闭 ×</button></div>
    {!run && <><label htmlFor="artifact-code">React 源码</label><textarea className="artifact-code" id="artifact-code" spellCheck={false}
      maxLength={20000} value={files['/App.tsx']} onChange={event => onDraftChange({ ...files, '/App.tsx': event.target.value })} /></>}
    <div className="artifact-actions">
      <button type="button" onClick={() => setRun(value => !value)}>{run ? '返回源码' : '运行预览'}</button>
      <button type="button" disabled={!draft} onClick={() => { setRun(false); onDraftChange() }}>恢复示例</button>
    </div>
    {run && <SandboxBoundary><Suspense fallback={<p className="artifact-loading" role="status">正在启动预览…</p>}>
      <SandboxRuntime files={files} onDraftChange={onDraftChange} />
    </Suspense></SandboxBoundary>}
  </dialog>
}
export default ArtifactPanel
