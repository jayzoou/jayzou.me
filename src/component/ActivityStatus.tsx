import s from './ActivityStatus.module.css'

export function ActivityDot({ working }: { working: boolean }) {
  return <span className={s.dot} data-working={working || undefined} aria-hidden="true" />
}

export function CodexStatus() {
  return <span className={s.status}>
    <span>正在用 Codex 工作</span>
    <span aria-hidden="true" className={s.editor}>
      <span className={s.line}><span>print</span>(<span>"Hello<span className={s.extra}>, World</span>!"</span>)</span>
    </span>
  </span>
}
