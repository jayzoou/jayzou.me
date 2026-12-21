import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Check, Pause, Play, RotateCcw } from 'lucide-react'
import { ExploreActive } from '../../lib/explore/entry'
import { questions } from './evidence'
import { RecordSheet } from './Manuscript'
import { edited, sampleQuestion, streamParts, type Manuscript } from './manuscriptData'
import { Fork } from './SiteFlow'
import { useTrial } from './useTrial'
import s from './Panorama.module.css'
import sheet from './Sheet.module.css'

export type Change = (values: Record<string, string>) => void

function Stream({ text, sample }: { text: string; sample: string }) {
  const paused = useContext(ExploreActive)
  const parts = streamParts(text)
  const [position, move] = useTrial(`stream:${sample}`, 0)
  const [play, setPlay] = useState(position === 0)
  const [raw, showRaw] = useTrial('sample:packet', false)
  const received = Math.min(parts.length, Math.max(1, position))
  const complete = received >= parts.length
  const delta = parts[received - 1]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlay(false)
  }, [])
  useEffect(() => {
    if (paused || !play || complete) return
    const timer = window.setTimeout(() => move(received + 1), received === 1 ? 1300 : 800)
    return () => window.clearTimeout(timer)
  }, [complete, move, paused, play, received])

  return <>
    <div className={s.transmit} data-packet={received % 2}>
      <small>text-delta {received} / {parts.length}</small>
      <button className={sheet.tool} aria-expanded={raw} onClick={() => showRaw(!raw)}>{raw ? '收起事件' : '看 SSE 事件'}</button>
    </div>
    {!raw && <div className={s.delta}>服务端发来 <mark key={received}>{delta}</mark></div>}
    {raw && <code className={s.packet}>data: {JSON.stringify({ type: 'text-delta', id: 'a', delta })}</code>}
    <div className={s.bubble}>{parts.slice(0, received - 1).join('')}<mark key={received}>{delta}</mark></div>
    <div className={s.picker}>
      <button onClick={() => {
        move(complete ? 1 : received)
        setPlay(complete || !play)
      }}>{complete ? <><RotateCcw size={14}/>重播</> : play ? <><Pause size={14}/>暂停</> : <><Play size={14}/>播放</>}</button>
      <button disabled={complete} onClick={() => { setPlay(false); move(received + 1) }}>接收下一段</button>
      <Link to="/ask/#explore=reply-demo">看实录 ↗</Link>
    </div>
  </>
}

export default function AnswerPreview({ stage, params, change, draft, mine }: {
  stage: number; params: URLSearchParams; change: Change; draft: Manuscript; mine: boolean
}) {
  const [record, setRecord] = useState(false)
  const local = { ...sampleQuestion(draft), section: 'local', label: '我的稿', heading: draft.title,
    quote: draft.body }
  const choices = edited(draft) ? [local, ...questions] : questions
  const q = mine ? local : questions.find(item => String(item.section) === params.get('sectionId')) ?? questions[1]
  const offline = params.has('offline')
  const evidence = !params.has('omit')
  const [raw, setRaw] = useTrial(`sample:quote:${q.section}`, false)
  const missing = mine ? '没有摘录，无法确认你的原稿内容。' : '没有相关原文，无法确认这两个按钮的具体写法。'
  const text = offline
    ? 'AI 暂停生成。' + (evidence ? mine ? local.hint : '站内原文写道，“' + q.quote + '”。' : '没有可展示的摘录。')
    : evidence ? q.hint : missing
  const source = <div className={s.source}>
    <small><BookOpen size={14}/>{mine ? '我的原稿 · 仅本地' : '简明 JavaScript · ' + q.heading}</small>
    “{q.quote}”
  </div>
  const picker = <div role="group" aria-label="选择示例问题" className={s.picker} data-custom={edited(draft) || undefined}>
    {choices.map(item => <button key={item.section} aria-pressed={q.section === item.section}
      onClick={() => change({ sectionId: String(item.section) })}>{item.label}</button>)}
  </div>

  if (stage === 4) return <Stream text={text} sample={[q.section, offline, evidence, draft.revision].join('-')}/>
  return <>
    {stage === 0 && <Fork draft={draft}/>}
    <div className={s.question}>{q.text}</div>
    {stage === 0 && picker}
    {stage === 1 && <>
      <div className={s.results} aria-live="polite">
        {choices.map(item => <div key={item.section} data-match={q === item}>
          {q === item ? <Check size={14}/> : <BookOpen size={13}/>}
          <span>{item.heading}</span><small>{item.section === 'local' ? '本地' : '原文'}</small>
        </div>)}
      </div>
      {picker}
    </>}
    {stage === 2 && <>
      {evidence ? source : <small>只有问题，缺少可引用的原文。</small>}
      <div className={s.outcome} aria-live="polite"><small>试答 · </small>{evidence ? q.hint : missing}</div>
      <button className={s.switch} aria-pressed={evidence}
        onClick={() => change({ omit: evidence ? '1' : '' })}>{evidence ? '移除摘录' : '带上摘录'}</button>
    </>}
    {stage === 3 && <>
      <div className={s.message}><small>{mine ? '我的原稿 · 模拟回答' : offline ? '站内回退' : '千问 · 示意回复'}</small>{text}</div>
      <button className={s.switch} aria-pressed={offline} onClick={() => change({ offline: offline ? '' : '1' })}>
        {offline ? '恢复模型' : '模拟模型不可用'}
      </button>
    </>}
    {stage === 5 && <>
      {raw && evidence && !offline ? source : <div className={s.message}><small>{mine ? '我的原稿 · 模拟回答' : offline ? '站内回退' : '阿橘'}</small>{text}</div>}
      {evidence && <div className={s.citation}>
        {!offline && <button className={s.switch} onClick={() => setRaw(!raw)}>{raw ? '看回复' : '看摘录'}</button>}
        {mine ? <button className={s.switch} aria-haspopup="dialog" onClick={() => setRecord(true)}>查看章节资料</button>
          : <Link to={'/posts/js_core/?mode=read#heading-' + q.section}>读原文 ↗</Link>}
      </div>}
      {record && <RecordSheet draft={draft} close={() => setRecord(false)}/>}
    </>}
  </>
}
