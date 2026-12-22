import { useTrial } from './useTrial'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUp, BookOpen, Braces, ChevronRight, FileCode2, GitFork, Globe, Library,
  Package, Pause, Play, RotateCcw,
} from 'lucide-react'
import CatFace from '../CatFace'
import DeskCat from '../DeskCat'
import { deskTitle } from '../../content/desk'
import HandwrittenName from '../HandwrittenName'
import HomeInvite from '../HomeInvite'
import { lookAt, type CatPose } from '../../lib/catMotion'
import Scene, { type ExampleProps } from './Scene'
import { pin, spotPath } from './scenes'
import { questions } from './evidence'
import s from './Guide.module.css'

export function Home({ topic, choose }: ExampleProps) {
  const [writing, replay] = useState(0)
  const [working, toggle] = useTrial('working', false)
  const [direction, look] = useTrial('direction', 0)
  const [pointer, turn] = useState<CatPose>()
  const pose = pointer ?? (direction ? lookAt(32 + direction * 112, 60) : undefined)
  function alternate() {
    turn(undefined)
    look(direction === 1 ? -1 : 1)
  }
  const face = useRef<SVGSVGElement>(null)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  function follow(x: number, y: number) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const rect = face.current?.getBoundingClientRect()
      if (rect?.width) turn(lookAt(64 * (x - rect.left) / rect.width, 64 * (y - rect.top) / rect.width))
    })
  }
  function select(id: string) {
    choose(id)
    if (id === 'cat' && topic.id === 'cat') alternate()
    if (id === 'signature') replay(n => n + 1)
    if (id === 'codex') toggle(!working)
  }
  const props = { topic, choose: select }
  const options = {
    cat: <button className={s.action} type="button" onClick={alternate}>换个方向看看</button>,
    signature: <button className={s.action} type="button" onClick={() => select('signature')}><RotateCcw size={15}/>重写签名</button>,
    codex: <button className={s.action} type="button" onClick={() => toggle(!working)}>{working ? '休息一会儿' : '开始敲键盘'}</button>,
    activity: <Link className={s.action} to={spotPath('stream')}>看聊天里的 SSE →</Link>,
    git: <Link className={s.action} to="/activity/?source=articles">看文章时间线 →</Link>,
  }
  const controls = options[topic.id as keyof typeof options]
  const local = topic.id === 'cat' || topic.id === 'signature'
  return <Scene {...props} hint="点签名、工作台或动态" controls={controls} local={local}>
    <div onPointerMove={e => { if (e.pointerType !== 'touch') follow(e.clientX, e.clientY) }}
      onPointerLeave={() => { cancelAnimationFrame(frame.current); turn(undefined) }}>
      <div className={s.mast}>
        <div className={s.brand}>
          <button {...pin('cat', props)} aria-label="阿橘的视线">
            <svg viewBox="0 0 64 64" width="32" height="32" ref={face} style={{ transform: 'rotate(' + (pose?.rotDeg ?? 0) + 'deg)' }} aria-hidden>
              <CatFace pose={pose}/>
            </svg>
          </button>
          <button {...pin('signature', props)} aria-label="重播手写签名"><HandwrittenName key={writing} animateUnderline/></button>
        </div>
        <span className={local ? s.wideOnly : undefined}>首页示例</span>
        {local && <div className={s.local}>{controls}</div>}
      </div>
      <div className={s.home}>
        <h2>你好，我是 Jay<span>。</span></h2>
        <HomeInvite to={spotPath('stream')} />
        <div className={s.desk}>
          <button {...pin('codex', props)}>
            <DeskCat open working={working}/>
            <span><small>{working ? '正在工作' : '1 篇文章 · 1 个项目'}</small>
              <strong>{working ? '阿橘正在敲键盘' : deskTitle}</strong></span>
          </button>
          <button {...pin('git', props)}><BookOpen size={17}/>简明 JavaScript<small>文章</small></button>
          <button {...pin('activity', props)}><GitFork size={17}/>SidePages<small>GitHub 动态</small></button>
        </div>
      </div>
    </div>
  </Scene>
}

const chunks = ['每次调用 ', 'createCounter()，', '都会创建', '一个新的 count。', '两只猫的按钮', '各自记住了', '自己的计数器，', '所以给阿橘点赞', '不会改变', '芝麻的数字。']
export function Chat({ topic, choose, paused }: ExampleProps & { paused: boolean }) {
  const [step, advance] = useTrial('step', chunks.length)
  const [playing, play] = useState(false)
  const stream = topic.id === 'stream'
  const done = step === chunks.length
  useEffect(() => {
    if (!stream) {
      play(false)
      advance(chunks.length)
      return
    }
    if (!playing || paused || done) return
    const timer = window.setTimeout(() => {
      advance(step + 1)
      if (step + 1 === chunks.length) play(false)
    }, 360)
    return () => clearTimeout(timer)
  }, [stream, paused, done, playing, step, advance])
  function toggle() {
    if (done) advance(0)
    play(!playing)
  }
  function select(id: string) {
    if (id === 'stream' && stream) toggle()
    else choose(id)
  }
  const props = { topic, choose: select }
  const controls = stream ? <>
    <button className={s.action} type="button" onClick={toggle}>
      {playing ? <Pause size={15}/> : <Play size={15}/>}{done ? '回放这段回答' : playing ? '暂停' : '继续回放'}
    </button>
    {!done && <code className={s.delta}>{step ? 'text-delta  ·  ' + chunks[step - 1] : '等待消息…'}</code>}
  </> : topic.id === 'bm25' ? <Link className={s.action} to="/posts/js_core/?mode=read#heading-9">回到引用的原文 →</Link>
    : topic.id === 'qwen' ? <Link className={s.action} to={spotPath('bm25')}>相关原文如何找到？</Link>
    : <Link className={s.action} to={spotPath('stream')}>接下来怎样收到回答？</Link>
  return <Scene {...props} controls={controls} local={stream} hint="本地回放，不会发送消息" extra={<Link to="?part=stream#lab">逐步回放 →</Link>}>
    <div className={s.mast}>
      <span className={s.brand}><svg viewBox="0 0 64 64" width="28" height="28" aria-hidden><CatFace/></svg><HandwrittenName animateUnderline={false}/></span>
      <span>问阿橘 · 对话示例</span>
    </div>
    <div className={s.chat}>
      <p>{questions[1].text}</p>
      <button className={s.byline} {...pin('qwen', props)}>
        <svg viewBox="0 0 64 64" width="25" height="25" aria-hidden><CatFace hovered={playing}/></svg>阿橘
      </button>
      <button {...pin('stream', props)} className={s.answer} aria-label={playing ? '暂停回复' : '回放流式回复'}>
        <span>{chunks.slice(0, step).join('')}{!done && <i/>}</span>
        <span aria-hidden>{chunks.join('')}</span>
      </button>
      {stream && <div className={s.local}>{controls}</div>}
      <button {...pin('bm25', props)} className={s.quote}>
        <span><BookOpen size={15}/>简明 JavaScript · 两只猫，各自计数</span>
        “{questions[1].quote}”</button>
      <button className={s.composer} {...pin('send', props)}>继续问阿橘…<ArrowUp size={18} aria-hidden/></button>
    </div>
  </Scene>
}

const outputs = [
  { id: 'hydrate', icon: Globe, title: '静态网页', line: 'dist/posts/js_core/index.html' },
  { id: 'assets', icon: Braces, title: '页面头部 · 预加载示例', line: '<link rel="modulepreload" …>' },
  { id: 'knowledge', icon: Library, title: '阿橘的知识快照', line: 'build/api/server/data/knowledge/' },
  { id: 'ci', icon: Package, title: '同一次提交的两个发布包', line: 'site-….tar.gz  +  api-….tar.gz' },
]
export function Build(props: ExampleProps) {
  const id = props.topic.id
  const dest = id === 'knowledge' ? 'bm25' : id === 'hydrate' ? 'highlight' : undefined
  const controls = id === 'routes' ? <code className={s.delta}>/posts/js_core/</code> : dest && <Link className={s.action} to={spotPath(dest)}>
    {dest === 'bm25' ? '看阿橘怎样引用它' : '看生成的文章'} →</Link>
  return <Scene {...props} hint="点文件看它从哪里来" controls={controls}
    extra={<Link to={'?part=' + (id === 'assets' ? 'assets' : 'static') + '#machine'}>拆开博客机 →</Link>}>
    <div className={s.mast}><button {...pin('routes', props)} className={s.file}><FileCode2 size={17}/> pages/posts/js_core/Index.mdx</button></div>
    <div className={s.build}>
      <h2>一篇文章，两份产物</h2>
      {outputs.map(({ id, title, icon: Icon, line }) => <button {...pin(id, props)} key={id}>
        <Icon size={20} aria-hidden/><span>{title}<code>{line}</code></span><ChevronRight size={16} aria-hidden/>
      </button>)}
    </div>
  </Scene>
}
