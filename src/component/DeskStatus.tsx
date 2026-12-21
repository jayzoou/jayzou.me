import { Music2 } from 'lucide-react'
import { ActivityDot, CodexStatus } from './ActivityStatus'
import type { HomeTask } from './DeskCat'
import s from './HomeActivity.module.css'

export const deskTitle = '阿橘 & jay 的日常'
const tasks = { writing: '正在写博客', testing: '正在测试', deploying: '正在部署' }

type Status = { working: boolean; task?: HomeTask; track?: { title: string; artist: string } }

export default function DeskStatus({ working, task, track }: Status) {
  const song = track && <bdi title={track.title}>{track.title}</bdi>
  return <span className={s.status} data-working={working || undefined} aria-live="polite" aria-atomic="true">
    {!working && <span className={s.meta}><Music2 size={14} aria-hidden />正在听网易云音乐</span>}
    <span className={s.primary}>
      {working && <ActivityDot working />}
      {working ? task ? tasks[task] : track ? '正在用 Codex 工作' : <span className={s.coding}><CodexStatus /></span> : song}
    </span>
    <span className={s.secondary}>
      {track && working && <><Music2 size={14} aria-hidden /><span className="sr-only">正在听网易云音乐</span></>}
      {track ? <span className={s.track}>{working && <>{song} · </>}<bdi title={track.artist}>{track.artist}</bdi></span> : deskTitle}
    </span>
  </span>
}
