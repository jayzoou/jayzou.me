import { useEffect, useState } from 'react'
import type { ChatIssue } from '../../lib/ai/chatSession'

const labels: Record<ChatIssue['kind'], string> = {
  stopped: '已停止回复。',
  interrupted: '回复中断，已保留收到的内容。',
  offline: '连接失败，请检查网络后重试。',
  timeout: '回复超时，可以重试。',
  limited: '请求过多，请稍后重试。',
  unavailable: '服务暂不可用，请稍后重试。',
  request: '这条请求未能完成，可以重试。',
}

const ReplyStatus = ({ issue, onRetry }: { issue: ChatIssue; onRetry?: () => void }) => {
  const [waiting, setWaiting] = useState(() => !!issue.retryAt && issue.retryAt > Date.now())
  useEffect(() => {
    if (!issue.retryAt) { setWaiting(false); return }
    const remaining = issue.retryAt - Date.now()
    setWaiting(remaining > 0)
    if (remaining <= 0) return
    const timer = setTimeout(() => setWaiting(false), remaining)
    return () => clearTimeout(timer)
  }, [issue.retryAt])
  const time = waiting && issue.retryAt ? new Date(issue.retryAt).toLocaleTimeString('zh-CN', { hour12: false }) : undefined
  return <div className="chat-reply-status">
    <span role={issue.kind === 'stopped' ? 'status' : 'alert'}>{time ? `请求过多，请在 ${time} 后重试。` : labels[issue.kind]}</span>
    {onRetry && <button type="button" onClick={onRetry} disabled={waiting}>重试回复</button>}
  </div>
}

export default ReplyStatus
