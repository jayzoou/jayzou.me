import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowUp, Play, RotateCcw, Square } from 'lucide-react'
import { useComposer } from '../chat/useComposer'
import { lookAt } from '../../lib/catMotion'
import CatFace from '../CatFace'
import { pin } from './scenes'
import Scene, { type ExampleProps } from './Scene'
import c from './Details.module.css'
import s from './Guide.module.css'

const Markdown = lazy(() => import('../chat/StreamingMarkdown'))
const reply = ['给两只猫', '**各建一个计数器**，', '每次点按钮，', '只会改动它自己的 ', '`count`。']
const snippet = '```js\nconst like = createCounter()\nlike() // 1\n```'
const moods = [
  { name: '等你提问', pose: lookAt(32, 36) },
  { name: '看你写字', pose: lookAt(88, 95) },
  { name: '思考中', pose: lookAt(12, -18) },
  { name: '正在回复', pose: lookAt(45, 86) },
]

export default function Compose(props: ExampleProps & { paused: boolean }) {
  const { topic, choose, paused } = props
  const [draft, write] = useState('')
  const { textarea, onKeyDown } = useComposer(draft)
  const [step, setStep] = useState(reply.length)
  const [playback, setPlayback] = useState<AbortController>()
  const running = !!playback
  const [preview, show] = useState<number>()
  const [plain, toggle] = useState(false)
  const [fence, reveal] = useState(false)
  const phase = running ? (step ? 3 : 2) : (draft ? 1 : 0)
  const mood = moods[topic.id === 'mood' ? preview ?? phase : phase]
  const text = reply.slice(0, step).join('')
  useEffect(() => {
    if (!playback || paused) return
    const timer = window.setTimeout(() => {
      setStep(step + 1)
      if (step + 1 === reply.length) setPlayback(undefined)
    }, step ? 620 : 950)
    const stop = () => clearTimeout(timer)
    playback.signal.addEventListener('abort', stop, { once: true })
    return () => {
      playback.signal.removeEventListener('abort', stop)
      stop()
    }
  }, [playback, paused, step])
  function play() {
    choose('abort')
    show(undefined)
    if (playback) {
      playback.abort()
      setPlayback(undefined)
    } else {
      setStep(0)
      setPlayback(new AbortController())
    }
  }
  return <Scene {...props} hint="本地演示，输入的文字不会发出" controls={topic.id === 'input' ?
    <button type="button" className={s.action} onClick={() => { write('为什么两只猫的赞互不影响？\n能用闭包解释吗？'); textarea.current?.focus() }}>填入两行示例</button>
    : topic.id === 'abort' && <button className={s.action} type="button" onClick={play}>{running ? '停止回复' : '从头重试'}</button>}>
    <div className={s.mast}><strong>问阿橘</strong><span>固定回复 · 仅本地演示</span></div>
    <div className={c.body}>
      <button className={c.mood} {...pin('mood', props)} onClick={() => { choose('mood'); show((moods.indexOf(mood) + 1) % moods.length) }}>
        <svg viewBox="0 0 64 64" width="38" height="38" aria-hidden style={{ transform: 'rotate(' + mood.pose.rotDeg + 'deg)' }}>
          <CatFace pose={mood.pose} hovered={mood === moods[3]}/>
        </svg>阿橘<small>{topic.id === 'mood' && preview !== undefined && '预演 · '}{mood.name}</small>
      </button>
      <div className={c.message} data-pin="markdown" data-selected={topic.id === 'markdown'}>
        <button type="button" className={c.mode} onClick={() => { choose('markdown'); toggle(!plain) }}>{plain ? '排版' : '看原稿'}</button>
        <div onClick={() => { choose('markdown'); toggle(!plain) }}>
          {!text ? running ? '正在想…' : '已停止' : plain ? text :
            <Suspense fallback={text}><Markdown text={text}/></Suspense>}
        </div>
      </div>
      <div className={c.code} data-pin="reply-code" data-selected={topic.id === 'reply-code'}
        onClick={event => {
          choose('reply-code')
          if (event.target instanceof Element && !event.target.closest('button') && window.getSelection()?.isCollapsed !== false) reveal(!fence)
        }}>
        <button type="button" className={c.mode} onClick={() => reveal(!fence)}>{fence ? '看代码块' : '看围栏'}</button>
        {fence ? <pre>{snippet}</pre> : <Suspense fallback={<pre>{snippet}</pre>}><Markdown text={snippet}/></Suspense>}
      </div>
      <div className={c.play}>
        <span role="status">{running ? '正在回放' : step < reply.length ? '已停止 · 保留已收文字' : '示例回复'}</span>
        <button className={c.small} {...pin('abort', props)} onClick={play}>
          {running ? <><Square size={14}/>停止</> : step < reply.length ? <><RotateCcw size={14}/>重试</> : <><Play size={14}/>回放</>}
        </button>
      </div>
      <form className={c.compose + ' chat-composer'} data-pin="input" data-selected={topic.id === 'input'}
        onSubmit={e => { e.preventDefault(); if (draft.trim() && !running) { write(''); play() } }}>
        <textarea rows={1} ref={textarea} placeholder="试写一条消息…" aria-label="试写一条消息" maxLength={600} value={draft}
          onFocus={() => choose('input')} onChange={e => { write(e.target.value); show(undefined) }} onKeyDown={onKeyDown}/>
        <button className="chat-send" type="submit" aria-label="模拟发送" disabled={running || !draft.trim()}><ArrowUp size={18}/></button>
      </form>
    </div>
  </Scene>
}
