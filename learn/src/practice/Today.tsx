import { relation } from './links'
import { ArrowRight, Check, RefreshCw } from 'lucide-react'
import type { useToday } from './useToday'
import type { Row } from './store'
type TodayState = ReturnType<typeof useToday>
export function Today({
  today,
  rows,
  start,
  last,
  resume,
}: {
  today: TodayState
  rows: Row[]
  start: (id: string) => void
  last?: Row
  resume: () => void
}) {
  const { picks, done, lost } = today
  const first =
    picks.find((p) => p.id === today.resume && !done.includes(p.id)) ?? picks.find((p) => !done.includes(p.id))
  if (!picks.length) return null
  return (
    <section className="today" aria-label="今日练习">
      <div className="today-lead">
        <div className="between">
          <strong>今天练 {picks.length} 题</strong>
          <span className="mint">
            {done.length} / {picks.length}
          </span>
        </div>
        {first ? (
          <button className="primary" onClick={() => start(first.id)}>
            {done.length || today.resume ? '继续这组' : '开始练习'}
            <ArrowRight size={16} />
          </button>
        ) : (
          <strong className="mint">本组已完成</strong>
        )}
        {last && (
          <button className="inline-link last-one" onClick={resume} title={last.title}>
            继续上次 · {last.title}
          </button>
        )}
      </div>
      {picks.map((item, i) => {
        const q = rows.find((r) => r.id === item.id)!
        const link = relation(q).effective
        const complete = done.includes(q.id)
        return (
          <div className="today-pick" key={q.id}>
            <div className="between">
              <small className={complete ? 'mint' : 'amber'}>
                {complete ? <Check size={14} /> : String(i + 1).padStart(2, '0')} {complete ? '已练' : item.reason}
              </small>
              {!complete && rows.length > picks.length && (
                <button className="quiet" aria-label={'替换第 ' + (i + 1) + ' 题'} onClick={() => today.swap(q.id)}>
                  <RefreshCw size={13} />
                  换题
                </button>
              )}
            </div>
            <button className="pick-title" onClick={() => start(q.id)}>
              {q.title}
            </button>
            {link && <small><a href={link.path}>课节 · {link.lesson.title}</a></small>}
          </div>
        )
      })}
      {lost && <small role="alert">无法保存本组进度，仅在当前页面有效。</small>}
    </section>
  )
}
