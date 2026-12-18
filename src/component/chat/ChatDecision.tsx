import { useEffect, useRef } from 'react'

type Decision = { kind: 'privacy'; enable: boolean; hasContent: boolean; hasUndo: boolean; confirm: () => void }
  | { kind: 'draft'; previous: string; current: string; restore: (draft: string) => void }

export default function ChatDecision({ decision, close }: { decision: Decision; close: (returnFocus: boolean) => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const element = panel.current
    if (!element) return
    cancel.current?.focus({ preventScroll: true })
    // Rotation and the on-screen keyboard can resize the available space after opening.
    const viewport = element.closest('.chat-workspace')
    const observer = new ResizeObserver(() => element.scrollIntoView({ block: 'nearest' }))
    observer.observe(element)
    if (viewport) observer.observe(viewport)

    // Wait for the click so collapsing the composer cannot move a button under the pointer.
    const outside = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || element.contains(event.target) ||
        event.target.closest('[aria-controls="chat-decision"]')) return
      close(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return
      event.preventDefault()
      close(true)
    }
    document.addEventListener('click', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      observer.disconnect()
      document.removeEventListener('click', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [close])

  return <div className="chat-decision" ref={panel} id="chat-decision" role="group"
    aria-label={decision.kind === 'privacy' ? '切换保存方式' : '恢复对话时，保留哪份草稿？'}>
    <div className="chat-decision-copy" id="chat-decision-copy">
      {decision.kind === 'privacy' ? <>
        {decision.hasContent && (decision.enable
          ? <p>将清除这个标签页已保存的对话和草稿。仍可继续聊天，刷新或离开助手页后内容消失。</p>
          : <p>当前对话和草稿将保存在这个标签页，刷新后可继续。</p>)}
        {decision.hasUndo && <p>切换后将无法撤销刚才的新对话。</p>}
      </> : <>
        <strong>恢复对话时，保留哪份草稿？</strong>
        <dl className="chat-drafts">
          <dt>原稿</dt><dd>{decision.previous}</dd>
          <dt>新稿</dt><dd>{decision.current}</dd>
        </dl>
      </>}
    </div>
    <div className="chat-decision-actions">
      <button type="button" ref={cancel} aria-describedby={decision.kind === 'privacy' ? 'chat-decision-copy' : undefined}
        onClick={() => close(true)}>取消</button>
      {decision.kind === 'privacy'
        ? <button className="chat-primary" type="button" onClick={decision.confirm}>{decision.enable ? '开启临时对话' : '恢复保存'}</button>
        : <>
          <button type="button" onClick={() => decision.restore(decision.previous)}>恢复原稿</button>
          <button className="chat-primary" type="button" onClick={() => decision.restore(decision.current)}>保留新稿</button>
        </>}
    </div>
  </div>
}
