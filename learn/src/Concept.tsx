import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, FlaskConical, MessagesSquare, X } from 'lucide-react'
import { ContextBody } from './Context'
import { allUnits, href, labHref, number, projectFor, titleFor, type Concept, type ReferencingUnit } from './course'
import './concept.css'

const articles = { context: ContextBody }
type Origin = { unit: ReferencingUnit; lab: boolean; back: () => void }

export function ConceptArticle({ concept, origin }: { concept: Concept; origin?: Origin }) {
  const Body = articles[concept.id]
  const related = allUnits.filter((u): u is ReferencingUnit => 'concept' in u && u.concept === concept)
  return <article className="concept-page">
    <header>
      <div className="kicker"><BookOpen size={17}/>概念 <i/>{concept.term}</div>
      <h1>{concept.title}</h1>
      <h2>{concept.question}</h2>
      <p>{concept.definition}</p>
    </header>
    <Body/>
    {related.length > 0 && <nav className="practice-links" aria-label="相关实践">
      <h2>动手验证</h2>
      {related.map(unit => <div key={unit.id}>
        {origin?.unit === unit && !origin.lab ? <button onClick={origin.back}><ArrowLeft size={17}/>回到刚才的{projectFor(unit.id).short}</button> :
          <a href={href(unit.id) + '#preview'}><MessagesSquare size={17}/>{projectFor(unit.id).short} · 第 {Number(number(unit.id))} 节 · {unit.title}<ArrowRight size={16}/></a>}
        {'labTitle' in unit && (origin?.unit === unit && origin.lab ? <button onClick={origin.back}><ArrowLeft size={17}/>回到刚才的实验</button> :
          <a href={labHref(unit.id)}><FlaskConical size={17}/>实验 · {unit.labTitle}<ArrowRight size={16}/></a>)}
      </div>)}
    </nav>}
  </article>
}

type View = 'brief' | 'full' | null

// Keep the sandboxed project mounted. History carries only the reading mode.
export function ConceptLookup({ unit, lab }: { unit: ReferencingUnit; lab: boolean }) {
  const { concept } = unit
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLAnchorElement>(null)
  const originY = useRef(0)
  const [view, show] = useState<View>(null)
  useEffect(() => {
    function restore(event: PopStateEvent) {
      const mode = event.state?.learnReading
      show(mode === 'brief' || mode === 'full' ? mode : null)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  useEffect(() => {
    const panel = dialog.current!
    if (!view) {
      if (!panel.open) return
      panel.close()
      // Fragment navigation can refocus #preview after popstate has fired.
      const frame = requestAnimationFrame(() => {
        window.scrollTo(0, originY.current)
        trigger.current?.focus({ preventScroll: true })
      })
      return () => cancelAnimationFrame(frame)
    }
    const previousTitle = document.title
    if (view === 'full') document.title = titleFor(concept.path)
    if (!panel.open) {
      originY.current = window.scrollY
      panel.showModal()
    }
    panel.scrollTop = 0
    panel.querySelector('button')?.focus({ preventScroll: true })
    return () => { document.title = previousTitle }
  }, [concept, view])

  function read(event: MouseEvent<HTMLAnchorElement>, mode: Exclude<View, null>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    if (mode === 'brief') history.pushState({ learnReading: mode }, '')
    else history.replaceState({ learnReading: mode }, '', concept.path)
    show(mode)
  }
  function back() { history.back() }

  return <>
    <a ref={trigger} className="lookup-link" href={concept.path} aria-haspopup="dialog" onClick={e => read(e, 'brief')}>
      <BookOpen size={15}/>查概念 · {concept.title}
    </a>
    <dialog ref={dialog} className={'reading-dialog ' + view} aria-label={concept.title + (view === 'full' ? '全文' : '简释')}
      onCancel={event => { event.preventDefault(); back() }}
      onClick={event => { if (event.target === event.currentTarget && view === 'brief') back() }}>
      {view === 'brief' && <div className="brief-body">
        <div className="between"><span className="kicker"><BookOpen size={16}/>概念 <i/>{concept.term}</span>
          <button aria-label="关闭简释" onClick={back}><X size={20}/></button>
        </div>
        <h2>{concept.title}</h2>
        <p>{concept.definition}</p>
        <p>{unit.example}{lab && 'labCheck' in unit ? unit.labCheck : unit.check}</p>
        <a className="inline-link" href={concept.path} onClick={e => read(e, 'full')}>阅读完整文章 <ArrowRight size={16}/></a>
      </div>}
      {view === 'full' && <>
        <div className="return-bar"><button className="inline-link" onClick={back}>
          <ArrowLeft size={16}/>{lab && 'labTitle' in unit ? '返回实验 · ' + unit.labTitle : '返回' + projectFor(unit.id).short + ' · 第 ' + Number(number(unit.id)) + ' 节'}
        </button></div>
        <ConceptArticle concept={concept} origin={{ unit, lab, back }}/>
      </>}
    </dialog>
  </>
}
