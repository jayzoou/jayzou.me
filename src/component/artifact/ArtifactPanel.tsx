import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Artifact } from '../../../shared/ai/contracts'
import type { DemoDraft } from '../../lib/ai/chatSession'

const SandboxRuntime = lazy(() => import('./SandboxRuntime'))
class SandboxBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <p role="alert">沙盒加载失败，可以关闭后重试。代码仍可查看。</p> : this.props.children }
}

const ArtifactPanel = ({ artifact, draft, onDraftChange, onClose }: {
  artifact: Artifact; draft?: DemoDraft; onDraftChange: (draft?: DemoDraft) => void; onClose: () => void
}) => {
  const dialog = useRef<HTMLDialogElement>(null)
  const [run, setRun] = useState(false)
  const files = draft ?? artifact.files
  useEffect(() => {
    const previous = document.activeElement
    dialog.current?.showModal()
    return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus() }
  }, [])
  return <dialog className="artifact-dialog" ref={dialog} aria-label={artifact.title} onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="artifact-heading"><div><strong>{artifact.title}</strong><p>预设示例 · 在独立沙盒中运行</p></div><button type="button" onClick={onClose} aria-label="关闭 Demo">关闭 ×</button></div>
    {!run && <><label htmlFor="artifact-code">React 源码</label><textarea className="artifact-code" id="artifact-code" spellCheck={false}
      maxLength={20000} value={files['/App.tsx']} onChange={event => onDraftChange({ ...files, '/App.tsx': event.target.value })} /></>}
    <div className="artifact-actions">
      <button type="button" onClick={() => setRun(value => !value)}>{run ? '返回源码' : '运行预览'}</button>
      <button type="button" disabled={!draft} onClick={() => { setRun(false); onDraftChange() }}>恢复示例</button>
    </div>
    {run && <SandboxBoundary><Suspense fallback={<p role="status">正在加载编辑器与运行环境…</p>}>
      <SandboxRuntime files={files} onDraftChange={onDraftChange} />
    </Suspense></SandboxBoundary>}
  </dialog>
}
export default ArtifactPanel
