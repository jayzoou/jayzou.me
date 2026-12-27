import { LessonActions } from './practice/Daily'
import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Bookmark, ListOrdered } from 'lucide-react'
import { Meter, RouteList, type LessonProps } from './App'
import { href, number, type Unit } from './course'
import type { Progress } from './progress'

type Question = { question: string; options: string[][]; answer: number }

export function Quiz({ info, progress }: { info: Question; progress: Progress }) {
  const [answer, select] = useState<number>()
  const right = answer === info.answer
  return <section id="quiz" className="work">
        <div className="between"><h2>换个情况试试</h2>
          {answer !== undefined && <button className="quiet" onClick={() => select(undefined)}>重新作答</button>}
        </div>
        <p>{info.question}</p>
        <div className="answers">{info.options.map(([label], i) =>
          <button key={label} aria-pressed={answer === i} onClick={() => {
            select(i)
            if (i === info.answer) progress.mark('solved')
          }}><span>{'ABC'[i]}</span>{label}</button>)}</div>
        {answer !== undefined && <div role="status" className={right ? 'feedback right' : 'feedback'}>
          <b>{right ? '答对了' : '再想一想'}</b> {info.options[answer][1]}
        </div>}
    </section>
}

export function LessonFrame({ unit, progress, lab, lookup, children }: LessonProps & { children: ReactNode }) {
  const { id } = unit
  const { overview, title } = progress.project
  const units: readonly Unit[] = progress.project.units
  const index = units.indexOf(unit)
  const next = units[index + 1]
  const prev = units[index - 1]
  const marked = progress.review.includes(id)
  return <div data-lesson={lab ? undefined : progress.project.key + '/' + id} className={'learning' + (lab ? ' standalone' : '')}>
    {!lab && <aside>
      <a href={overview} className="quiet"><ArrowLeft size={15}/>课程概览</a>
      <h3>{title}</h3><Meter progress={progress}/><RouteList current={unit} progress={progress}/>
    </aside>}
    <article>
      {!lab && <details className="mobile-nav">
        <summary><ListOrdered size={16}/>课程目录 <Meter progress={progress}/></summary>
        <RouteList current={unit} progress={progress}/>
      </details>}
      <div className="between">
        {lab ? <a href="/labs/" className="quiet"><ArrowLeft size={15}/>所有实验</a> :
          <span className="kicker">第 {number(id)} 节 <i/>{unit.topic}</span>}
        <button className="quiet" aria-pressed={marked} onClick={() => progress.mark('review')}>
          <Bookmark size={15} fill={marked ? 'currentColor' : 'none'}/>{marked ? '已标记复习' : '标记复习'}
        </button>
      </div>
      <div className="lesson-heading">
        <h1>{lab && 'labTitle' in unit ? unit.labTitle : unit.title}</h1>
        {lookup}
      </div>
      {children}
      {!lab && <LessonActions unit={unit}/>}
      {!lab && <nav className="between lesson-nav" aria-label="课节切换">
        <a className="quiet" href={prev ? href(prev.id) : overview}><ArrowLeft size={16}/>{prev ? '上一节' : '课程概览'}</a>
        <a className="inline-link" href={next ? href(next.id) : overview}>{next ? '下一节' : '回到课程'}{next && <span> · {next.title}</span>} <ArrowRight size={16}/></a>
      </nav>}
    </article>
  </div>
}
