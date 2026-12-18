import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Copy, Expand, FileCode2, X } from 'lucide-react'
import guide from 'virtual:agent-source'
import { useClipboardFeedback } from '../../../lib/useClipboardFeedback'
import type { Selection, Snippet, Topic } from './guide'
import { Write } from './play/Workshop'

const parts = Object.keys(guide) as Topic[]
const AskLine = lazy(() => import('./AskLine'))

function Line({ row, number }: { row: Snippet['rows'][number]; number: number }) {
  return <span className="rv-source-line">
    <span aria-hidden="true">{number}</span>
    <code>{row.map(([text, color], i) => <span key={i} style={{ color }}>{text}</span>)}</code>
  </span>
}

function Context({ snippet, close }: { snippet: Snippet; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { state, copy } = useClipboardFeedback()
  const { path, revision, start, line, rows } = snippet
  const [ask, setAsk] = useState(false)
  const source = rows.map(row => row.map(([text]) => text).join('')).join('\n')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    const box = el.querySelector<HTMLElement>('.rv-source-window')!
    const current = box.querySelector<HTMLElement>('[aria-current]')!
    const resize = new ResizeObserver(() => {
      box.scrollTop = current.offsetTop - Math.max(0, (box.clientHeight - current.offsetHeight) / 2)
    })
    resize.observe(box)
    return () => {
      resize.disconnect()
      el.close()
    }
  }, [])
  function dismiss() {
    dialog.current?.close()
    close()
  }
  return <dialog ref={dialog} className="rv-context" aria-label="源码上下文" onCancel={dismiss}
    onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
    <div>
      <div className="rv-row">
        <strong>{snippet.label} · 第 {line} 行</strong>
        <button aria-label="关闭源码" onClick={dismiss}><X size={18}/></button>
      </div>
      <small>{path} · 版本 {revision}</small>
      <div className="rv-source-window" tabIndex={0} role="region" aria-label="附近的源码">
        {rows.map((row, i) => <div key={i} aria-current={start + i === line ? 'location' : undefined}>
          <Line row={row} number={start + i}/>
        </div>)}
      </div>
      <div className="rv-row">
        <small>第 {start}–{start + rows.length - 1} 行</small>
        <button onClick={() => void copy(source)}>
          {state === 'copied' ? <Check size={15}/> : <Copy size={15}/>}
          {state === 'copied' ? '已复制' : state === 'failed' ? '复制失败，请手动选择' : '复制这段'}
        </button>
      </div>
      <div className="rv-source-note">{snippet.note}</div>
      <details onToggle={e => setAsk(e.currentTarget.open)}>
        <summary>向阿橘追问这一行 · AI</summary>
        {ask && <Suspense fallback={<small>正在准备提问框…</small>}><AskLine snippet={snippet}/></Suspense>}
      </details>
    </div>
  </dialog>
}

type Props = { selection: Selection; choose: (next: Selection) => void }

export function SourceGuide({ selection, choose }: Props) {
  const { topic, mode, step } = selection
  const item = guide[topic]
  const steps = item[mode]
  const current = steps[step]
  const [expanded, expand] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const initial = useRef(selection)
  const next = parts[(parts.indexOf(topic) + 1) % parts.length]

  // Reveal the explanation after a deliberate selection, never as chunks arrive.
  useLayoutEffect(() => {
    const el = panel.current
    if (!el || selection === initial.current) return
    const note = el.querySelector('.rv-source-note')!
    const field = el.closest('.rv-agent')!.querySelector('.rv-room:not([hidden]) form input')!
    const bar = el.closest('.rv-page')!.querySelector('.rv-bar')!
    const reveal = () => {
      const viewport = window.visualViewport
      const top = viewport?.offsetTop || 0
      const bottom = top + (viewport?.height ?? innerHeight)
      const edge = bar.getBoundingClientRect().bottom
      const limit = Math.max(edge, top) + 8
      const head = el.getBoundingClientRect().top
      const typing = field === document.activeElement
      const keep = typing ? Math.min(head, field.getBoundingClientRect().top) : head
      const delta = note.getBoundingClientRect().bottom + 64 - bottom
      if (head < limit) window.scrollBy(0, head - limit)
      else if (delta > 0 && keep > limit) window.scrollBy(0, Math.min(delta, keep - limit))
    }
    reveal()
    const viewport = window.visualViewport
    if (selection.topic !== 'draft' || !viewport) return
    function keyboard() {
      if (field === document.activeElement) reveal()
    }
    viewport.addEventListener('resize', keyboard)
    return () => viewport.removeEventListener('resize', keyboard)
  }, [selection])

  return <section ref={panel} aria-label="React 源码伴读" className="rv-guide">
    <div className="rv-row rv-guide-head">
      <select aria-label="选择界面部位" value={topic} onChange={e => choose({ topic: e.target.value as Topic, mode, step: 0 })}>
        {parts.map(part => <option key={part} value={part}>{guide[part].label}</option>)}
      </select>
      <div className="rv-switch" role="group" aria-label="源码来源">
        <button aria-pressed={mode === 'practice'} onClick={() => choose({ topic, mode: 'practice', step: 0 })}>本页练习</button>
        <button aria-pressed={mode === 'home'} onClick={() => choose({ topic, mode: 'home', step: 0 })}>首页源码</button>
      </div>
    </div>
    <div className="rv-source">
      <button onClick={() => expand(true)} className="rv-file" aria-label="查看源码上下文" title="查看源码上下文">
        <FileCode2 size={15}/>{current.path.split('/').at(-1)} · L{current.line}
        <span>上下文 <Expand size={14}/></span>
      </button>
      <Line number={current.line} row={current.rows[current.line - current.start]}/>
      <div className="rv-steps" role="group" aria-label="关键代码">
        {steps.map(({ label, line }, i) =>
          <button key={label} onClick={() => choose({ ...selection, step: i })} aria-pressed={step === i}
            title={'第 ' + line + ' 行'}>{label}</button>)}
      </div>
    </div>
    <div className="rv-source-note" aria-live="polite" aria-atomic="true">
      <span className="sr-only">{item.label} · 第 {current.line} 行。</span>{current.note}
    </div>
    <div className="rv-parallel">{item.vue}</div>
    <div className="rv-extra">{item.deep}</div>
    <Write topic="agent" part={topic}/>
    <details className="rv-tutor" key={topic}>
      <summary>阿橘伴读 · {item.quiz[0]}</summary>
      {item.quiz[1]}
    </details>
    <div className="rv-row rv-more">
      <a href={'#heading-' + item.chapter}>回看第 {item.chapter} 章</a>
      <button onClick={() => choose({ topic: next, mode, step: 0 })}>下一处 · {guide[next].label} <ArrowRight size={14}/></button>
    </div>
    {expanded && <Context snippet={current} close={() => expand(false)}/>}
  </section>
}
