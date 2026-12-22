import { deskTasks } from '../content/desk'
import s from './ActivityStatus.module.css'

export function ActivityDot({ working }: { working: boolean }) {
  return <span className={s.dot} data-working={working || undefined} aria-hidden="true" />
}

export function CodexStatus({ typing }: { typing: boolean }) {
  return <span className={s.codex}>
    <span>{deskTasks.coding}</span>
    {typing && <span aria-hidden="true" className={s.editor}>
      <span className={s.line}><span>print</span>(<span>"Hello<span className={s.extra}>, World</span>!"</span>)</span>
    </span>}
  </span>
}
