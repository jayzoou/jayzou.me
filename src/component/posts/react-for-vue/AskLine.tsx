import { useChat } from '@ai-sdk/react'
import { useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { createSingleTurnTransport, messageSchemas } from '../../../lib/ai/client'
import { ReadingIndex } from '../../../lib/ai/readingIndex'
import type { PortfolioMessage } from '../../../../shared/ai/contracts'
import StreamingMarkdown from '../../chat/StreamingMarkdown'
import type { Snippet } from './guide'

export default function AskLine({ snippet }: { snippet: Snippet }) {
  const [draft, edit] = useState('')
  const [asked, setAsked] = useState('')
  const [stopped, setStopped] = useState(false)
  const path = useLocation().pathname.replace(/\/?$/, '/')
  const index = useContext(ReadingIndex)
  const transport = useMemo(() => createSingleTurnTransport('/api/chat'), [])
  const { messages, sendMessage, stop, status, clearError, error, setMessages } = useChat<PortfolioMessage>({ transport, ...messageSchemas })
  useEffect(() => () => { void stop() }, [stop])
  const busy = status === 'submitted' || status === 'streaming'
  const latest = messages.at(-1)
  const answer = latest?.role === 'assistant' ? latest.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n') : ''
  const unavailable = !busy && asked && !answer && !stopped

  function ask() {
    const question = draft.trim()
    if (busy || !question) return
    const line = snippet.rows[snippet.line - snippet.start].map(([token]) => token).join('').trim()
    const text = [
      '请用 Vue 开发者熟悉的概念解释 React，结合第六章和这一行回答。',
      snippet.path + ' L' + snippet.line + ' · ' + snippet.label,
      line,
      question,
    ].join('\n')
    setStopped(false)
    clearError()
    setMessages([])
    setAsked(question)
    void sendMessage({ text }, { body: { reference: { path, anchor: 'heading-6', version: index?.version } } })
  }

  return <div className="rv-ask">
    <small>提交后，本站 AI 将收到当前章节引用、选中行和这次提问。练习对话和其他草稿留在本页。</small>
    <form onSubmit={event => { event.preventDefault(); ask() }}>
      <input aria-label="关于这行的提问" placeholder="这行和 Vue 有什么区别？" value={draft} maxLength={500} onChange={e => edit(e.target.value)}/>
      {busy ? <button key="stop" type="button" onClick={() => { setStopped(true); void stop() }}>停止回答</button>
        : <button key="ask" className="rv-primary" disabled={!draft.trim()}>问阿橘</button>}
    </form>
    {asked && <small>本次提问 · {asked}</small>}
    {answer && <StreamingMarkdown text={answer} final={!busy}/>}
    <div role="status">{stopped ? '已停止回答。' : busy && !answer ? '阿橘正在读这行代码…'
      : error || unavailable ? 'AI 暂时无法回答。可以重试，或先读本页的讲解和自测。' : ''}</div>
  </div>
}
