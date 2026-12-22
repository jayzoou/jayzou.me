import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ChevronRight, Code2, MousePointerClick } from 'lucide-react'
import type { Shared } from '../../lib/explore/share'
import { nextSteps, notes, scenes, type Annotation } from './scenes'
import TryIt from './TryIt'
import { useTrial } from './useTrial'
import { parts } from './inventory'
import { sourceUrl } from './evidence'
import s from './Guide.module.css'

export type ExampleProps = { topic: Annotation; choose: (id: string) => void }
type Props = ExampleProps & {
  children: ReactNode
  controls?: ReactNode
  local?: boolean
  extra?: ReactNode
  seed?: Shared<'feature'>
  why?: string
  hint: string
}

function Related({ topic, seed }: Pick<Props, 'topic' | 'seed'>) {
  const [expanded, setExpanded] = useTrial(`more:${topic.id}`, false)
  const toggle = useRef<HTMLButtonElement>(null)
  const id = useId()
  const [first, ...more] = nextSteps(topic)
  if (!first) return null

  return <section className={s.related} aria-label="相关体验" onKeyDown={event => {
    if (event.key === 'Escape' && expanded && !event.defaultPrevented) {
      event.preventDefault()
      setExpanded(false)
      toggle.current?.focus()
    }
  }}>
    <div className={s.primary}>
      <TryIt target={first.target} action={first.action} seed={seed} className={s.next}/>
      {more.length > 0 && <button type="button" ref={toggle} className={s.more}
        aria-label={expanded ? '收起相关体验' : '展开另外 ' + more.length + ' 个相关体验'}
        aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
        +{more.length}<ChevronDown size={14} aria-hidden/>
      </button>}
    </div>
    {more.length > 0 && <div id={id} hidden={!expanded}>
      {expanded && more.map(step => <TryIt key={step.id} target={step.target} action={step.action} seed={seed} className={s.next}/>)}
    </div>}
  </section>
}

function Recipe({ topic }: { topic: Annotation }) {
  const { id } = topic
  const [recipe, setRecipe] = useTrial(`recipe:${id}`, false)
  const entry = parts.find(p => p.id === (topic.question ?? id))
  if (!entry) return null
  return <details className={s.recipe} open={recipe} onToggle={event => setRecipe(event.currentTarget.open)}>
    <summary><span>我也想做</span><span> · 实现与源码</span> <ChevronDown size={16} aria-hidden/></summary>
    <p>{topic.how}</p>
    <code>{topic.sample}</code>
    <a href={sourceUrl(entry.files[0])} target="_blank" rel="noreferrer">
      <Code2 size={15} aria-hidden/>{entry.files[0]} ↗
    </a>
    <Link to={'?item=' + (topic.question ?? id) + '#parts'} state={{ fromSpot: id }}>实现与源码 <ChevronRight size={15} aria-hidden/></Link>
  </details>
}

// Measurements stay in the stage's coordinates, including when the page is scrolled.
export default function Scene({ topic, choose, children, controls, local, extra, why, hint, seed }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const wire = useRef<SVGSVGElement>(null)
  const dot = useRef<HTMLSpanElement>(null)
  const previous = useRef(topic.id)
  const pending = useRef<{ id: string; keyboard: boolean } | null>(null)
  const { id, scene } = topic
  const others = notes.filter(n => n.scene === scene && n !== topic)
  useLayoutEffect(() => {
    const root = stage.current, sheet = paper.current, end = dot.current, line = wire.current
    const pin = sheet?.querySelector<HTMLElement>('[data-pin="' + id + '"]')
    // The next example can replace the controls. Move focus after React commits it.
    if (pending.current?.id === id) {
      if (pending.current.keyboard) {
        const target = pin?.querySelector<HTMLElement>('button:enabled, input:enabled, textarea:enabled, select:enabled, [tabindex="0"]') ?? pin
        target?.focus({ preventScroll: true })
      }
      pending.current = null
      sheet?.scrollIntoView({ block: 'nearest' })
    }
    if (!root || !sheet || !end || !line || !pin) return
    if (previous.current !== id && !line.clientWidth && !pin.matches(':has(:is(input, textarea, select):focus)')) {
      // On phones a tap near the top can otherwise leave the new explanation off screen.
      const bottom = end.getBoundingClientRect().bottom + 96
      const room = pin.getBoundingClientRect().top - 58
      if (room > 0 && bottom > window.innerHeight) {
        window.scrollBy({ top: Math.min(room, bottom - window.innerHeight), behavior: 'instant' })
      }
    }
    previous.current = id
    const measure = () => {
      if (!line.clientWidth) return
      const rect = root.getBoundingClientRect(), a = pin.getBoundingClientRect(), b = end.getBoundingClientRect()
      const header = id === 'cat' || id === 'signature'
      const x = (header ? a.left + a.width / 2 : a.right + 3) - rect.left
      const y = (header ? a.bottom + 3 : a.top + a.height / 2) - rect.top
      // Follow the simulated header divider so the wire never crosses the signature.
      const lead = header ? (pin.closest('.' + s.mast)?.getBoundingClientRect().bottom ?? a.bottom) - rect.top : y
      const tx = b.left + b.width / 2 - rect.left, ty = b.top + b.height / 2 - rect.top
      const mx = (sheet.getBoundingClientRect().right - rect.left + tx) / 2
      const r = Math.min(13, Math.abs(lead - ty) / 2), turn = Math.sign(ty - lead) * r
      line.querySelector('path')?.setAttribute('d',
        'M' + x + ',' + y + ' V' + lead + ' H' + (mx-r) + ' Q' + mx + ',' + lead + ' ' + mx + ',' + (lead+turn)
        + ' V' + (ty-turn) + ' Q' + mx + ',' + ty + ' ' + (mx+r) + ',' + ty + ' H' + tx)
      const point = line.querySelector('circle')
      point?.setAttribute('cx', String(x))
      point?.setAttribute('cy', String(y))
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const element of [root, sheet, end, pin]) observer.observe(element)
    // A collapsed code window can move its toolbar button without resizing the button.
    if (pin.parentElement) observer.observe(pin.parentElement)
    return () => observer.disconnect()
  }, [id])

  return <div className={s.stage} ref={stage}>
    <div className={s.preview}>
      <div className={s.paper} ref={paper} aria-label={scenes[scene].title + '示例'} role="region">
        {children}
      </div>
      <div className={s.caption}>
        <span><MousePointerClick size={16} aria-hidden/>{hint}</span>
        <Link to={scenes[scene].href}>{scenes[scene].link}<ArrowUpRight size={15} aria-hidden/></Link>
      </div>
    </div>
    <svg className={s.wire} ref={wire} width="100%" height="100%" aria-hidden="true">
      <path key={id} stroke="currentColor" strokeWidth="1.5" fill="none"/>
      <circle r="4" fill="currentColor"/>
    </svg>
    <aside className={s.note} aria-label="实现说明">
      <div aria-live="polite" aria-atomic="true">
        <div className={s.meta}><span ref={dot}/><b>{topic.label}</b><small>{topic.when}</small></div>
        <h2 key={id}>{topic.tech}</h2>
        <p>{why ?? topic.why}</p>
      </div>
      {controls && <div className={local ? s.wideOnly : s.controls}>{controls}</div>}
      <Related key={id} topic={topic} seed={seed}/>
      <div className={s.reference}>
        <Recipe key={id} topic={topic}/>
        {extra}
      </div>
      <section className={s.others} aria-label="这页还有">
        <h3>这页还有</h3>
        {others.map(n => <button type="button" key={n.id} onClick={event => {
          pending.current = { id: n.id, keyboard: event.currentTarget.matches(':focus-visible') }
          choose(n.id)
        }}>{n.label}<span>{n.tech}</span><ChevronRight size={15} aria-hidden/></button>)}
      </section>
    </aside>
  </div>
}
