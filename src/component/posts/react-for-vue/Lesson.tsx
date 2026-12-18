import '../../lab/lab.css'
import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Link2, Search, X } from 'lucide-react'
import { codeLabel } from '../../codeLabel'
import { articleHeadingsContext, headingLinkSearch } from '../../articleHeadingsContext'
import { useClipboardFeedback } from '../../../lib/useClipboardFeedback'
import { Lookup } from './Lookup'
import { Ecosystem, type Track } from './Ecosystem'
import { ProgressButton, Resume, Workshop } from './play/Workshop'
import { preferredLevel, rememberLevel } from './play/useProgress'
import './lesson.css'

type Position = { element: Element; top: number }

export function Lesson({ children }: { children: ReactNode }) {
  const [deep, setDeep] = useState(false)
  const [lookup, setLookup] = useState(false)
  const [track, choose] = useState<Track>('做 Agent')
  const [url, setUrl] = useState('')
  const sharedSearch = deep ? '?level=deep' : ''
  const { state, copy } = useClipboardFeedback()
  const { activeId } = useContext(articleHeadingsContext)
  const article = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLButtonElement>(null)
  const position = useRef<Position | null>(null)
  const lastLab = useRef<Element | null>(null)

  function rememberLab(target: EventTarget) {
    if (target instanceof Element && !tools.current?.contains(target) && !target.closest('dialog')) {
      lastLab.current = target.closest('.rv-lab')
    }
  }

  useLayoutEffect(() => {
    function restore() {
      setDeep(new URLSearchParams(location.search).get('level') === 'deep')
    }
    const page = new URL(location.href)
    if (!page.hash && !page.searchParams.has('level') && preferredLevel()) {
      page.searchParams.set('level', 'deep')
      history.replaceState(history.state, '', page)
    }
    restore()
    window.addEventListener('popstate', restore)
    const hash = location.hash
    const frame = requestAnimationFrame(() => {
      if (hash && hash === location.hash && location.search.includes('level=deep')) {
        document.getElementById(hash.slice(1))?.scrollIntoView()
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('popstate', restore)
    }
  }, [])

  useLayoutEffect(() => {
    const anchor = position.current
    if (anchor) {
      window.scrollBy(0, anchor.element.getBoundingClientRect().top - anchor.top)
      position.current = null
    }
  }, [deep])

  function switchTo(next: boolean) {
    if (deep === next || !article.current || !tools.current) return
    // Keep the exercise in view even if the previous chapter ends halfway down the screen.
    const edge = tools.current.getBoundingClientRect().bottom
    const visible = Array.from(article.current.children).filter(child => {
      const { top, bottom } = child.getBoundingClientRect()
      return child !== tools.current && child.tagName !== 'DIALOG' && top < window.innerHeight && bottom > edge
    })
    const current = visible.find(child => child === lastLab.current) ?? visible.find(child => {
      const { top, bottom } = child.getBoundingClientRect()
      return child.classList.contains('rv-lab') && bottom > edge + 80 && top < window.innerHeight - 80
    }) ?? visible[0]
    if (current) {
      const collapsing = current.classList.contains('rv-deep') && !next
      const element = collapsing ? current.previousElementSibling ?? current : current
      position.current = { element, top: collapsing ? edge + 12 : element.getBoundingClientRect().top }
    }
    const page = new URL(location.href)
    if (next) page.searchParams.set('level', 'deep')
    else page.searchParams.delete('level')
    history.replaceState(history.state, '', page)
    rememberLevel(next)
    setUrl('')
    setDeep(next)
  }

  function share() {
    const page = new URL(location.pathname, location.origin)
    page.search = sharedSearch
    page.hash = activeId || 'heading-1'
    setUrl(page.href)
    void copy(page.href)
  }

  return <div className="rv-page" data-level={deep ? 'deep' : 'basic'} ref={article}
    onFocusCapture={e => rememberLab(e.target)} onPointerDownCapture={e => rememberLab(e.target)}>
    <Workshop deep={deep} change={switchTo} activeId={activeId}>
      <div className="rv-bar" data-knowledge-exclude="" ref={tools}>
        <div role="group" aria-label="讲解深度" className="rv-switch">
          <button aria-pressed={!deep} onClick={() => switchTo(false)}>入门版</button>
          <button aria-pressed={deep} onClick={() => switchTo(true)}>深度版</button>
        </div>
        <ProgressButton/>
        <button ref={search} className="rv-find" aria-label="按 Vue 查" aria-haspopup="dialog" onClick={() => setLookup(true)}><Search size={16}/><span>按 Vue 查</span></button>
        <a href="#heading-7">生态地图</a>
        <button onClick={share} aria-label={state === 'copied' ? '已复制' : '分享当前章节和版本'} title="分享当前章节和版本">
          {state === 'copied' ? <Check size={17}/> : <Link2 size={17}/>}
        </button>
        {state === 'failed' && url && <div className="rv-copy">
          <label>手动复制链接<input readOnly value={url} onFocus={e => e.target.select()} /></label>
          <button aria-label="关闭链接" onClick={() => setUrl('')}><X size={16}/></button>
        </div>}
      </div>
      {lookup && <Lookup close={(jump, target) => {
        setLookup(false)
        if (target) choose(target)
        if (!jump) search.current?.focus({ preventScroll: true })
      }}/>}
      <div className="rv-start" data-knowledge-exclude="">
        <span>{deep ? '看每一步怎么执行，试试出错的写法。' : '六章动手练习 · 约 30 分钟'}</span>
        <a href="#heading-6">直接看 Agent 对话框 →</a>
      </div>
      <Resume/>
      <headingLinkSearch.Provider value={sharedSearch}>{children}</headingLinkSearch.Provider>
    </Workshop>
    <Ecosystem selected={track} choose={choose}/>
  </div>
}

export function Deep({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rv-deep" aria-label={title}>
    <div className="rv-deep-title"><span>深度版</span>{title}</div>
    {children}
  </section>
}

export function Compare({ children }: { children: ReactNode }) {
  return <div className="rv-compare">{children}</div>
}

export function Vue({ children }: { children: ReactNode }) {
  const [shown, show] = useState(false)
  return <div className="rv-vue" data-shown={shown}>
    <button className="rv-toggle" aria-expanded={shown} onClick={() => show(!shown)}>{shown ? '收起' : '对照'} Vue 写法</button>
    <div><codeLabel.Provider value="Vue">{children}</codeLabel.Provider></div>
  </div>
}

export function ReactCode({ children }: { children: ReactNode }) {
  return <div className="rv-react"><codeLabel.Provider value="React">{children}</codeLabel.Provider></div>
}

export function Lab({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rv-lab" aria-label={title} data-knowledge-exclude="">
    <div className="rv-title">{title}</div>
    {children}
  </section>
}
