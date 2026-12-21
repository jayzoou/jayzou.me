import { lazy, Suspense, useContext, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen, Code2, House, Layers, MessagesSquare, PackageOpen, Network, PanelsTopLeft } from 'lucide-react'
import { ExploreActive } from '../../lib/explore/entry'
import { useHydrated } from '../../lib/useHydrated'
import { modules, labs, parts, type Lab, type Module } from './inventory'
import { chapters, notes, scenes, spotPath, type Scene } from './scenes'
import Panorama from './Panorama'
import PartsIndex from './PartsIndex'
import Reading from './Reading'
import { Home, Chat, Build } from './Samples'
import s from './Guide.module.css'

const Workbench = lazy(() => import('./Workbench'))
const Experiments = lazy(() => import('./Experiments'))
const icons = [House, BookOpen, Code2, MessagesSquare, PackageOpen]
const examples = {
  home: Home, read: Reading, chat: Chat, build: Build,
  catalog: lazy(() => import('./Catalog')),
  figures: lazy(() => import('./Figures')),
  editor: lazy(() => import('./Editor')),
  algorithm: lazy(() => import('./Algorithm')),
  inspect: lazy(() => import('./Inspect')),
  trace: lazy(() => import('./Trace')),
  checks: lazy(() => import('./Checks')),
  connections: lazy(() => import('./Connections')),
  layout: lazy(() => import('./Layout')),
  cart: lazy(() => import('./Cart')),
  compose: lazy(() => import('./Compose')),
  loading: lazy(() => import('./Loading')),
}

function Extension({ part, lab, children }: { part?: Module; lab?: Lab; children: ReactNode }) {
  const active = useContext(ExploreActive)
  const [trials, record] = useState<string[]>([])
  const mark = (name: string) => record(previous => previous.includes(name) ? previous : [...previous, name])
  const page = part ? 'build' : lab === 'stream' ? 'chat' : 'read'
  return <>
    <nav className={s.back} aria-label="返回本站幕后">
      <Link to={spotPath(scenes[page].start)}><ArrowLeft size={16}/> 本站幕后 · {scenes[page].title}</Link>
      <Link to="/inside/#parts">全站技术 · {parts.length} 问</Link>
    </nav>
    {lab && <h1 className="sr-only">本站幕后 · {labs[lab]}</h1>}
    <Suspense fallback={<p role="status">正在打开{part ? '博客机' : '实验'}…</p>}>
      {part && <Workbench part={part} mark={mark} trials={trials}/>}
      {lab && <Experiments lab={lab} mark={mark} paused={active}>{children}</Experiments>}
    </Suspense>
  </>
}

export default function Inside({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const ready = useHydrated()
  const [discover, introduce] = useState(false)
  useEffect(() => {
    if (!ready || !new URLSearchParams(location.search).has('spot') || location.hash) return
    try {
      if (sessionStorage.getItem('inside-intro')) return
      sessionStorage.setItem('inside-intro', 'seen')
    } catch { return }
    introduce(true)
    const timer = window.setTimeout(() => introduce(false), 2300)
    return () => { window.clearTimeout(timer); introduce(false) }
  }, [ready, location.hash, location.search])
  const params = new URLSearchParams(ready ? location.search : '')
  const hash = ready ? location.hash : ''
  const value = params.get('part')
  const part = (Object.keys(modules) as Module[]).find(key => key === value) ?? (hash === '#machine' ? 'react' : undefined)
  const lab = (Object.keys(labs) as Lab[]).find(key => key === value) ?? (hash === '#lab' ? 'code' : undefined)
  const item = parts.find(p => p.id === params.get('item'))
  const index = !!item || hash === '#parts' || params.has('q') || params.has('section')
  const topic = notes.find(n => n.id === params.get('spot')) ?? notes[0]
  const insideVisit = typeof location.state?.insideVisit === 'string' ? location.state.insideVisit : location.key
  const returnParams = ready && typeof location.state?.overview === 'string' ? location.state.overview : ''
  const example = !index && params.has('spot')
  const journey = params.get('journey')
  const story = journey === 'answer' || journey === 'article' ? journey : undefined
  const active = useContext(ExploreActive)
  const scene = topic.scene
  const chapter = chapters.find(group => group.pages.some(page => page === scene)) ?? chapters[0]
  const Example = examples[scene]
  function choose(id: string) {
    if (id !== topic.id) void navigate(spotPath(id), { preventScrollReset: true, state: returnParams ? { overview: returnParams, insideVisit: location.state?.insideVisit } : undefined })
  }

  if (!index && (lab || part)) return <Extension part={part} lab={part ? undefined : lab}>{children}</Extension>
  return <div className={s.guide} data-paused={active} data-discover={discover || undefined}>
    <header className={s.intro} data-map={!index && !example && !story || undefined} data-story={!index && !example ? story : undefined}>
      <div className={s.eyebrow}>{example
        ? <Link state={{ insideVisit: location.state?.insideVisit }} to={returnParams ? '?' + returnParams : '/inside/'}><ArrowLeft size={15}/>{returnParams.includes('journey=') ? '继续演示' : '技术全景'}</Link> : <><i/> 本站幕后</>} <span>/</span> {example ? '逛示例' : 'JAYZOU.ME'}</div>
      <h1>这个博客是怎么做的<span>？</span></h1>
      <p>{example ? '点一点示例里的细节，看它是怎么实现的。'
        : index ? '按功能找技术，也可以直接搜索文件名。'
        : story === 'article' ? '从一份 MDX 原稿开始，看看两个点赞按钮是怎样动起来的。'
        : story === 'answer' ? '换个问题，看阿橘怎样找到原文，再把回答一段段送回来。'
        : '同一份原稿，怎样变成网页和阿橘的资料？'}</p>
    </header>
    <nav className={s.nav} aria-label="本站幕后" data-overview={!example || undefined}>
      {!example && <>
        <Link to="/inside/" state={{ insideVisit }} aria-current={!story && !index ? 'page' : undefined} aria-label="技术全景">
          <Network size={17} aria-hidden/><span>技术全景</span><span className={s.short}>全景</span>
        </Link>
        <Link state={{ insideVisit }} to="?journey=article" aria-current={story === 'article' && !index ? 'page' : undefined} aria-label="一篇文章的诞生">
          <BookOpen size={17} aria-hidden/><span>一篇文章的诞生</span><span className={s.short}>文章生成</span>
        </Link>
        <Link state={{ insideVisit }} to="?journey=answer" aria-current={story === 'answer' && !index ? 'page' : undefined} aria-label="阿橘如何回答">
          <MessagesSquare size={17} aria-hidden/><span>阿橘如何回答</span><span className={s.short}>阿橘回答</span>
        </Link>
        <Link to={spotPath('cat')} aria-label="逛示例">
          <PanelsTopLeft size={17} aria-hidden/><span>逛示例</span><span className={s.short}>示例</span>
        </Link>
      </>}
      {example && chapters.map((group, i) => {
        const key = group.pages[0]
        const Icon = icons[i]
        return <Link key={key} to={spotPath(scenes[key].start)} aria-label={group.title}
          aria-current={!index && chapter === group ? 'page' : undefined}>
          <Icon size={17} aria-hidden/><span>{group.title}</span>
          <span className={s.short}>{['首页', '阅读', '互动', '问答', '构建'][i]}</span>
        </Link>
      })}
      <Link to="/inside/#parts" aria-label={'全站技术 ' + parts.length + ' 问'} aria-current={index ? 'page' : undefined}>
        <Layers size={17} aria-hidden/><span>全站技术</span> <small>{parts.length} 问</small>
      </Link>
    </nav>
    {!index && !example && <Panorama key={insideVisit} story={story} params={params}>{children}</Panorama>}
    {example && <>
      <nav className={s.examples} aria-label={chapter.title + '示例切换'}>
        <span>示例</span>
        {chapter.pages.map((key: Scene) => <Link key={key} to={spotPath(scenes[key].start)}
          aria-current={scene === key ? 'page' : undefined}>{scenes[key].label}</Link>)}
      </nav>
      <Suspense fallback={<p role="status">正在打开{scenes[scene].label}…</p>}>
        <Example topic={topic} choose={choose} paused={active}>{children}</Example>
      </Suspense>
    </>}
    {(!ready || index) && <PartsIndex item={item} ready={ready} params={params}/>}
    {!ready && <><span id="machine"/><span id="lab"/></>}
  </div>
}
