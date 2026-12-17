import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ChatTrace } from '../../lib/ai/chatTrace'

export default function ReplyProgress({ trace }: { trace: ChatTrace }) {
  const [visible, show] = useState(false)
  const state = useSyncExternalStore(trace.subscribe, trace.snapshot, trace.snapshot)
  useEffect(() => {
    const timer = setTimeout(() => show(true), 350)
    return () => clearTimeout(timer)
  }, [])
  if (!visible || !state || state.first || state.outcome) return null
  const last = state.events.at(-1)?.event
  const label = last?.stage === 'search' ? (last.paths.length ? '已找到 ' + last.paths.length + ' 个相关章节' : '未找到匹配章节')
    : last?.stage === 'tool' ? '正在整理工具结果' : last?.stage === 'model' ? '正在组织回答'
    : state.headers ? '正在处理问题' : '正在连接助手'
  return <p role="status" className="chat-muted"><span className="chat-thinking" aria-hidden="true" />{label}…</p>
}
