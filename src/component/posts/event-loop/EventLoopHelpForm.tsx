import { useContext, useEffect, useId, useMemo, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import type { PortfolioMessage } from '../../../../shared/ai/contracts'
import { eventLoopExercises, type EventLoopAction, type EventLoopExercise } from '../../../../shared/ai/eventLoopLesson'
import { createChatTransport, messageSchemas } from '../../../lib/ai/client'
import ContentReveal from '../../ContentReveal'
import { lessonMode } from './lessonMode'

export default function EventLoopHelpForm({ exercise, prediction }: { exercise: EventLoopExercise; prediction?: string }) {
  const transport = useMemo(() => createChatTransport('/api/articles/event-loop/help', { exercise }), [exercise])
  const { messages, status, error, sendMessage, setMessages, stop, clearError } = useChat<PortfolioMessage>({ transport, ...messageSchemas })
  const mode = useContext(lessonMode)
  const [reasoning, setReasoning] = useState('')
  const id = useId()
  const busy = status === 'submitted' || status === 'streaming'
  const part = messages.at(-1)?.parts.find(item => item.type === 'data-eventLoopHelp')
  const question = eventLoopExercises[exercise]

  useEffect(() => () => { void stop() }, [stop])
  useEffect(() => { if (mode === 'read') void stop() }, [mode, stop])

  const ask = (action: EventLoopAction) => {
    if (busy || (action === 'feedback' && !reasoning.trim())) return
    const attempt = [prediction && `我的预测：${prediction}`, reasoning.trim() || '请给我一点提示。'].filter(Boolean).join('\n')
    clearError()
    setMessages([])
    void sendMessage({ text: attempt }, { body: { action } })
  }

  return <div className="lesson-help-form">
    <label htmlFor={id}>写下你的推理</label>
    <textarea id={id} value={reasoning} onChange={event => setReasoning(event.currentTarget.value)} maxLength={500} rows={3} />
    <div className="lesson-controls">
      <button type="button" disabled={busy} onClick={() => ask('hint')}>给我一点提示</button>
      <button type="button" disabled={busy || !reasoning.trim()} onClick={() => ask('feedback')}>看看我的推理</button>
      {busy && <button type="button" onClick={() => { void stop() }}>停止点拨</button>}
    </div>
    <div role="status">
      {busy && '正在准备点拨…'}
      {part?.type === 'data-eventLoopHelp' && <ContentReveal animation="inline">
        <p>{part.data.simulated && <strong>演示提示 · </strong>}{part.data.text} <a href={`#${question.anchor}`}>回到原文</a></p>
      </ContentReveal>}
    </div>
    {error && <ContentReveal animation="inline"><p role="alert">AI 点拨暂时不可用。作者提示：{question.hint}</p></ContentReveal>}
  </div>
}
