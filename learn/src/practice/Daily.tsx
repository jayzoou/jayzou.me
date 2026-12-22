import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarClock, CodeXml, MessageCircle, X } from 'lucide-react'
import { LessonPractice } from '../PracticeScope'
import { href, type LessonEntry, type Unit } from '../course'
import { due, getIndex } from './store'
import { boardPath, planKey } from './plan'
import { personal } from './api'
import { definition, matches, unitValue } from './links'

const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })))

export function Daily() {
  const [info, setInfo] = useState<{ due: number; total: number; done: number }>()
  useEffect(() => {
    let alive = true
    function update() {
      // Count the same questions as the review queue, including browser-only exercises.
      void getIndex()
        .then(({ questions }) =>
          alive && setInfo({
            total: questions.length,
            due: questions.filter(due).length,
            done: questions.filter((q) => q.answered).length,
          }),
        )
        .catch(() => { if (alive) setInfo(undefined) })
    }
    update()
    window.addEventListener('pageshow', update)
    return () => {
      alive = false
      window.removeEventListener('pageshow', update)
    }
  }, [])
  return (
    info && (
      <div className="daily">
        <a href="/practice/?review=1">
          <CalendarClock size={19} />
          今日复习 <b>{info.due}</b> 题
        </a>
        <a href={boardPath()}>学习计划与专项</a>
        <a href="/practice/">今天练 {Math.min(3, info.total)} 题</a>
        <a href="/practice/">
          已作答 {info.done} / {info.total} <ArrowRight size={17} />
        </a>
      </div>
    )
  )
}

export function LessonActions(props: { unit: Unit } | { lesson: LessonEntry }) {
  const key = 'unit' in props ? props.unit.id : unitValue(props.lesson)
  const [open, show] = useState(false)
  const panel = useRef<HTMLDialogElement>(null)
  const [linked, setLinked] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [count, setCount] = useState(0)
  const [canLink, allow] = useState(false)
  useEffect(() => {
    allow(personal())
    if (open) return
    let alive = true
    void getIndex()
      .then((data) => {
        const rows = data.questions.filter(q => matches(q, key))
        const first = rows.find(q => definition(q)?.contentId === 'day1-history') ?? rows[0]
        if (alive) {
          setLinked(first?.id ?? '')
          setCount(rows.filter(due).length)
          setDays([...new Set(rows.flatMap(q => {
            const day = q.subjectId === 'frontend-ai' && planKey(q.day)
            return day ? [day] : []
          }))])
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [key, open])
  const id = linked
  return (
    <div className="lesson-actions">
      {'unit' in props && ['start', 'chunks', 'stream'].includes(key) &&
        <div className="unit-practice"><LessonPractice path={href(props.unit.id)} project /></div>}
      {'unit' in props && key !== 'challenge' && (
        <a href={'/projects/?lesson=' + key} className="inline-link">
          <CodeXml size={17} />
          跟着本节做项目
        </a>
      )}
      {id && <a className="inline-link" href={'/practice/?subject=&unit=' + key}>本节题库与复习</a>}
      {days.map(day => <a key={day} className="inline-link" href={boardPath(day)}>{day} 计划与排期</a>)}
      {count > 0 && <a className="inline-link" href={'/practice/?review=1&unit=' + key}>本节到期 {count} 题</a>}
      {canLink && (
        <a className="inline-link" href={'/practice/?mode=edit&associate=' + key}>
          从题库关联本节
        </a>
      )}
      {id && (
        <button
          className="inline-link"
          onClick={() => {
            show(true)
            panel.current?.showModal()
          }}
        >
          <MessageCircle size={17} />
          练习相关面试题
        </button>
      )}
      <dialog className="practice-modal" ref={panel} onClose={() => show(false)}>
        <button className="quiet" onClick={() => panel.current?.close()}>
          <X size={17} />
          返回当前课节
        </button>
        {open && id && (
          <Suspense fallback={<p>正在打开练习…</p>}>
            <Practice embedded={id} lesson={key} />
          </Suspense>
        )}
      </dialog>
    </div>
  )
}
