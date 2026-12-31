import { useChat } from '@ai-sdk/react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { ArrowUpLeft, ArrowUpRight, ChevronDown, MessageCircle, Send, Square, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { PortfolioMessage, Source } from '../../../shared/ai/contracts'
import { blockText, chapter, locate, pick, preview, type Focus, type PageScope } from '../../lib/ai/articleSelection'
import { ChatRequestError, createChatTransport, messageArticles, messageSchemas } from '../../lib/ai/client'
import { askPath } from '../../lib/pageRoutes'
import StreamingMarkdown from '../chat/StreamingMarkdown'
import { VerificationCard } from './Verification'
import './ReaderPanel.css'

export type Conversation = { focus: Focus; draft: string; messages: PortfolioMessage[] }
type Props = {
  scope: PageScope
  session: Conversation
  revision: number
  latest: RefObject<Conversation | undefined>
  undo?: () => void
  collapsed: boolean
  change: (target: Focus) => void
  finish: (keep: boolean, source?: Focus) => void
}

const Picker = memo(function Picker({ scope, focus, change }: Pick<Props, 'scope' | 'change'> & { focus: Focus }) {
  const options = Array.from(document.querySelectorAll<HTMLElement>('main [data-aju], main [data-reading-activity]'))
    .filter(node => !node.closest('[hidden]') && (node.dataset.readingActivity || !node.closest('[data-knowledge-exclude]')))
  const title = chapter(focus.node, scope)
  const selection = focus.selection
  const current = selection ? options.indexOf(focus.node) : -1
  return <>
    <div className="reader-context-actions">
      <label>更换原文
        <select aria-label="选择原文或实验" value={current < 0 ? '' : current} onChange={event => {
          const node = options[Number(event.target.value)]
          if (node) change(pick(node, scope))
        }}>
          <option disabled value="">选择段落、代码或实验</option>
          {options.map((node, i) => <option key={i} value={i}>
            {i + 1}. {node.dataset.readingActivity ? '实验 · ' + node.getAttribute('aria-label')
              : (node.tagName === 'PRE' ? '代码 · ' : '') + blockText(node).slice(0, 55)}
          </option>)}
        </select>
      </label>
      {title && selection?.kind !== 'section' && <button onClick={() => change(pick(title, scope))}>改问整节</button>}
      {selection && <button onClick={() => change({ node: focus.node })}>移除引用</button>}
    </div>
    {selection?.kind === 'code' && blockText(focus.node).includes('\n') && <div className="reader-lines">
      {(['start', 'end'] as const).map((key, i) => <label key={key}>{i ? '到' : '从'}
        <select aria-label={i ? '结束行' : '起始行'} value={selection[key]} onChange={event => {
          const line = Number(event.target.value)
          change(pick(focus.node, scope, i ? Math.min(selection.start, line) : line,
            i ? line : Math.max(selection.end, line)))
        }}>{blockText(focus.node).split('\n').map((line, k) =>
          <option key={k} value={k + 1}>第 {k + 1} 行 {line.slice(0, 45)}</option>)}</select>
      </label>)}
    </div>}
  </>
})

function suggestedQuestion(focus: Focus) {
  switch (focus.selection?.kind) {
    case 'code': return '这段代码为什么这样写？'
    case 'activity': return '这个实验要观察什么变化？'
    case 'section': return '这一节想解决什么问题？'
    case 'paragraph': return preview(focus).includes('引用编号') ? '这里漏查了什么？' : '能举个例子解释这句话吗？'
  }
}

function Thread({ scope, session, latest, collapsed, finish }: Omit<Props, 'change' | 'undo' | 'revision'>) {
  const { focus } = session
  const [draft, setDraft] = useState(session.draft)
  const transport = useMemo(() => createChatTransport(), [])
  const [direct, setDirect] = useState<string>()
  const { messages, sendMessage, stop, status, error, clearError } = useChat<PortfolioMessage>({
    transport, ...messageSchemas, messages: session.messages,
    onFinish({ message, finishReason }) {
      if (finishReason === 'stop' && message.metadata?.direct) setDirect(message.id)
    },
  })
  const busy = status === 'submitted' || status === 'streaming'
  const [stopped, setStopped] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const { selection, notice } = focus
  const enabled = !!selection && !notice
  const example = enabled && !messages.length && !draft && suggestedQuestion(focus)

  useLayoutEffect(() => {
    latest.current = { focus, draft, messages }
  }, [focus, draft, messages, latest])
  useEffect(() => () => { void stop() }, [stop])
  useEffect(() => {
    // Keep native keyboard navigation and type-ahead inside the picker across context changes.
    if (!collapsed && enabled && !document.activeElement?.closest('.reader-context select, .reader-panel header'))
      input.current?.focus({ preventScroll: true })
  }, [collapsed, enabled])
  useEffect(() => {
    const el = log.current
    if (!follow.current || !el || collapsed) return
    // Keep the end of the answer and its action together, even with five excerpts below.
    const card = !busy && el.lastElementChild?.querySelector('[data-verification]')
    el.scrollTop = card
      ? el.scrollTop + card.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom + 12
      : el.scrollHeight
  }, [messages, collapsed, busy])
  function send() {
    const text = draft.trim()
    if (!enabled || !text || busy) return
    follow.current = true
    setStopped(false)
    clearError()
    setDraft('')
    void sendMessage({ text }, { body: { selection } })
  }
  function reveal(source: Source) {
    const target = locate(source, scope)
    if (target) finish(true, target)
  }
  return <>
    <div className="reader-log" ref={log} role="log" aria-label="本文问答记录" onScroll={e => {
      const el = e.currentTarget
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 36
    }}>
      {!messages.length && <p className="reader-hint">{enabled
        ? (selection.kind === 'section' ? '可以问整节，也可以在原文选一句，点「问这段」。' : '发送时只提交问题和原文位置。')
        : '选中正文，或从「更换原文」里选择段落、代码或实验。'}</p>}
      {example && <button className="reader-example" type="button" onClick={() => {
        setDraft(example)
        input.current?.focus({ preventScroll: true })
      }}><ArrowUpLeft size={15} aria-hidden />填入问题 · {example}</button>}
      {messages.map((message, i) => {
        const previous = messages[i - 1]
        const mine = message.role === 'user'
        const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('')
        const sources = messageArticles(message)?.map(source => locate(source, scope) ? source : undefined) ?? []
        return mine ? <p key={message.id} className="reader-question">{text}</p> : <div key={message.id}>
          <StreamingMarkdown text={text} evidence={sources} reveal={reveal} final={!busy || i < messages.length - 1} />
          {message.metadata?.verification && (!busy || i < messages.length - 1) &&
            <VerificationCard reference={message.metadata.verification} auto={message.id === direct}
              originalQuestion={previous?.role === 'user' ? previous.parts.flatMap(p => p.type === 'text' ? [p.text] : []).join('') : undefined}
              sampling={scope.path === '/posts/ai/full-context-or-retrieval/'} returnToText={() => finish(true, focus)} />}
          <div className="reader-sources">{sources.map((s, index) => s &&
            <button key={index} type="button" title={s.excerpt} onClick={() => reveal(s)}>
              <span>{index + 1}</span>{s.excerpt.slice(0, 54)}{s.excerpt.length > 54 && '…'}
            </button>)}</div>
        </div>
      })}
      {busy && <p role="status">阿橘正在回答…</p>}
      {stopped && <p role="status">已停止回答</p>}
      {error && <p role="alert">{error instanceof ChatRequestError && error.issue.kind === 'request'
        ? '无法核对原文，请刷新后重选或改问整节。' : '暂时没有收到完整回答，请稍后重试。'}</p>}
    </div>
    <form className="reader-form" onSubmit={e => { e.preventDefault(); send() }}>
      <textarea ref={input} aria-label="就原文提问" placeholder={messages.length ? '接着问…' : '哪里没看懂？'}
        disabled={!enabled} value={draft} rows={2} maxLength={1000} onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey && (e.ctrlKey || e.metaKey || !matchMedia('(pointer: coarse)').matches)) {
            e.preventDefault()
            send()
          }
        }}/>
      {busy ? <button key="stop" type="button" aria-label="停止回答" onClick={() => { setStopped(true); void stop() }}>
        <Square size={15} fill="currentColor" aria-hidden /></button>
        : <button key="send" type="submit" aria-label="发送问题" disabled={!enabled || !draft.trim()}><Send size={17} aria-hidden /></button>}
    </form>
  </>
}

export default function ReaderPanel({ scope, session, latest, revision, undo, collapsed, finish, change }: Props) {
  const { focus } = session
  const { selection, notice } = focus
  const title = selection ? chapter(focus.node, scope) : undefined
  const heading = title?.textContent
  const panel = useRef<HTMLElement>(null)
  const dock = useRef<HTMLDivElement>(null)
  const minimize = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (collapsed) return
    // Opening by touch should not summon the soft keyboard or pan the document.
    if (matchMedia('(pointer: coarse)').matches && !document.activeElement?.matches(':focus-visible')) {
      minimize.current?.focus({ preventScroll: true })
    }
    const viewport = window.visualViewport
    const element = dock.current
    if (!viewport || !element) return
    const fit = () => {
      if (viewport.scale !== 1) return
      element.style.height = viewport.height + 'px'
      element.style.top = viewport.offsetTop + 'px'
    }
    fit()
    viewport.addEventListener('resize', fit)
    viewport.addEventListener('scroll', fit)
    return () => {
      viewport.removeEventListener('resize', fit)
      viewport.removeEventListener('scroll', fit)
    }
  }, [collapsed])
  useEffect(() => {
    if (collapsed || (selection && !notice)) return
    panel.current?.querySelector('select')?.focus({ preventScroll: true })
  }, [collapsed, selection, notice, revision])
  return <div className="reader-dock" ref={dock} hidden={collapsed}>
    <aside hidden={collapsed} ref={panel} aria-label="阿橘陪读" className="reader-panel" onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); finish(true) }
    }}>
      <header>
        <MessageCircle size={17} aria-hidden /><strong>问阿橘</strong>
        {undo && <button type="button" onClick={undo}>撤销切换</button>}
        <button type="button" onClick={() => change({ node: focus.node })}>新对话</button>
        <button type="button" ref={minimize} aria-label="收起问答，保留对话" title="收起，保留对话" onClick={() => finish(true)}><ChevronDown size={19} /></button>
        <button type="button" aria-label="关闭问答并清空" title="关闭并清空" onClick={() => finish(false)}><X size={18} /></button>
      </header>
      <div className="reader-context">
        {selection && <>
          <strong>{selection.kind === 'code' ? '代码 · 第 ' + selection.start + (selection.end === selection.start ? '' : '–' + selection.end) + ' 行'
            : selection.kind === 'paragraph' ? '选中原文' : selection.kind === 'activity' ? '当前实验' : '整节'}</strong>
          <div className={selection.kind === 'code' ? 'reader-snippet' : ''}>{preview(focus)}</div>
        </>}
        {notice && <span role="alert">{notice}</span>}
        <Picker focus={focus} scope={scope} change={change} />
      </div>
      <Thread key={revision} {...{ scope, session, latest, collapsed, finish }} />
      <footer>仅本页有效
        <Link to={askPath} state={title ? { askSection: { path: scope.path, anchor: title.id, version: scope.version }, heading } : undefined}>
          {title ? '带整节去独立对话' : '去独立对话'}<ArrowUpRight size={14} aria-hidden /></Link>
      </footer>
    </aside>
  </div>
}
