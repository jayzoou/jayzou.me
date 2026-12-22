import { Music2 } from 'lucide-react'
import type { Track } from '../../shared/activity'
import { deskTasks, deskTitle } from '../content/desk'
import { ActivityDot, CodexStatus } from './ActivityStatus'
import type { HomeTask } from './DeskCat'
import s from './ActivityStatus.module.css'

type Status = { working: boolean; task?: HomeTask; track?: Track; timeline?: boolean }

export default function DeskStatus({ working, task, track, timeline }: Status) {
  const song = track && <bdi title={track.title}>{track.title}</bdi>
  const showTitle = working && !track && !timeline
  return <span className={s.status} data-working={working || undefined} aria-live="polite" aria-atomic="true">
    {showTitle && <span className={s.meta}><ActivityDot working />{deskTitle}</span>}
    {working ? <span className={s.primary}>
      {!showTitle && <ActivityDot working />}
      {task ? deskTasks[task] : <span className={s.coding}><CodexStatus typing={!track} /></span>}
    </span> : track ? <>
      <span className={s.meta}><Music2 size={14} aria-hidden />在听歌</span>
      <span className={s.primary}>{song}</span>
    </> : deskTitle}
    {track && <span className={s.secondary}>
      {working && <Music2 size={14} aria-hidden />}
      <span className={s.track}>
        {working && <>一边听 {song} · </>}<bdi title={track.artist}>{track.artist}</bdi>
      </span>
    </span>}
  </span>
}
