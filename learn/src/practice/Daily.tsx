import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarClock, CodeXml, MessageCircle, X } from 'lucide-react'
import type { Unit } from '../course'
import { due, getIndex } from './store'
import { personal } from './api'
import bank from './bank.json'

const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })))

export function Daily() {
  const [info, setInfo] = useState<{ due: number; total: number; done: number }>()
  useEffect(() => {
    if (!personal()) return
    function update() {
      // Count the same questions as the review queue, including browser-only exercises.
      void getIndex()
        .then(({ questions }) =>
          setInfo({
            total: questions.length,
            due: questions.filter(due).length,
            done: questions.filter((q) => q.answered).length,
          }),
        )
        .catch(() => setInfo(undefined))
    }
    update()
    window.addEventListener('pageshow', update)
    return () => window.removeEventListener('pageshow', update)
  }, [])
  return (
    info && (
      <div className="daily">
        <a href="/practice/?review=1">
          <CalendarClock size={19} />
          今日复习 <b>{info.due}</b> 题
        </a>
        <a href="/practice/">今天练 {Math.min(3, info.total)} 题</a>
        <a href="/practice/">
          已作答 {info.done} / {info.total} <ArrowRight size={17} />
        </a>
      </div>
    )
  )
}

export function LessonActions({ unit }: { unit: Unit }) {
  const [open, show] = useState(false)
  const panel = useRef<HTMLDialogElement>(null)
  const [linked, setLinked] = useState('')
  const [canLink, allow] = useState(false)
  useEffect(() => {
    allow(personal())
    let alive = true
    void getIndex()
      .then((data) => {
        if (alive) setLinked(data.questions.find((q) => q.unit === unit.id)?.id ?? '')
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [unit.id])
  const target =
    bank.find((q) => q.id === 'day1-history' && unit.id === 'stream') ?? bank.find((q) => q.unit === unit.id)
  const id = target?.id || linked
  return (
    <div className="lesson-actions">
      {unit.id !== 'challenge' && (
        <a href={'/projects/?lesson=' + unit.id} className="inline-link">
          <CodeXml size={17} />
          跟着本节做项目
        </a>
      )}
      {!id && canLink && (
        <a className="inline-link" href={'/practice/?mode=edit&associate=' + unit.id}>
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
            <Practice embedded={id} lesson={unit.id} />
          </Suspense>
        )}
      </dialog>
    </div>
  )
}
