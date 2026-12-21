import { useState } from 'react'
import { bestFrom, branch, itineraries, overlaps, program, score, type Show } from '../../../lib/lab/festival'
import { Choices, Lab } from '../js-core/Reading'
import Button from '../../ui/Button'
import s from './Festival.module.css'

const clock = (step: number) => (13 + Math.floor(step / 2)) + (step % 2 ? ':30' : ':00')
const names = (shows: readonly Show[]) => shows.map(show => show.name).join('、') || '一场都不看'
const notices = [program.filter((_, i) => i % 2 === 0), program.filter((_, i) => i % 2 === 1)]

export function Merge() {
  const [merged, set] = useState<Show[]>([])
  const [mistake, warn] = useState('')
  const lists = notices.map(list => list.filter(show => !merged.includes(show)))
  const finished = lists.some(list => !list.length)
  const rest = lists.flat()
  function copy(index: number) {
    const chosen = lists[index][0]
    const other = lists[1 - index][0]
    if (chosen.start > other.start) {
      warn(chosen.name + '前面还漏了一场。' + other.name + '在 ' + clock(other.start) + ' 就开演了。')
      return
    }
    set([...merged, chosen])
    warn('')
  }
  return <Lab title="下一行抄哪一场？">
    <div className={s.piles}>
      {lists.map((list, n) => <div key={n}>
        <span>{n ? '今早加场' : '昨晚公布'}</span>
        {list.map((show, i) => {
          const label = clock(show.start) + ' ' + show.name
          return !i && !finished
            ? <Button key={show.name} onClick={() => copy(n)}>{label}</Button>
            : <span key={show.name}>{label}</span>
        })}
        {!list.length && <span>抄完了</span>}
      </div>)}
    </div>
    <div className={s.result} role="status">
      <b>节目单</b>&emsp;{merged.length ? names([...merged, ...(finished ? rest : [])]) : '等你填第一行'}
      <div>{mistake || (finished ? '一边抄完，剩下的' + names(rest) + '直接接在末尾。' : '点两列中开场更早的第一行。')}</div>
    </div>
    <div className={s.controls}>
      <Button disabled={!merged.length} onClick={() => { set(merged.slice(0, -1)); warn('') }}>退一步</Button>
      <Button disabled={!merged.length && !mistake} onClick={() => { set([]); warn('') }}>重排</Button>
    </div>
  </Lab>
}

const original = [program[0], program[4], program[5]]

export function Itinerary() {
  const [tickets, set] = useState(original)
  function toggle(show: Show) {
    set(program.filter(item => item === show ? !tickets.includes(item) : tickets.includes(item) && !overlaps(item, show)))
  }
  return <Lab title="自己换一张票">
    <div className={s.hint}>{tickets === original ? '点标着「冲突」的魔术，换掉话剧。' : '点节目换掉冲突的票。'}点已选的票可以取消。每格半小时。</div>
    <div className={s.schedule}>
      {program.map(show => {
        const selected = tickets.includes(show)
        const conflict = tickets.some(item => overlaps(item, show))
        return <button type="button" key={show.name} aria-pressed={selected} onClick={() => toggle(show)}>
          <b>{show.name}</b>
          <span className={s.track} aria-hidden><i style={{ gridColumn: (show.start + 1) + ' / ' + (show.end + 1) }}/></span>
          <span>{clock(show.start)}–{clock(show.end)}</span>
          <span>{selected ? '已选' : conflict ? '冲突' : '可加'}</span>
        </button>
      })}
    </div>
    <div className={s.result} role="status"><b>{tickets.length} 场</b>&emsp;{names(tickets)}</div>
    <div className={s.controls}>
      <Button onClick={() => set(original)}>恢复原票</Button>
      <Button onClick={() => set([])}>清空</Button>
    </div>
  </Lab>
}

export function Branches() {
  const [choices, set] = useState<boolean[]>([])
  const { tickets, remaining } = branch(choices)
  const [first] = remaining
  const options = itineraries(remaining)
  const best = options.reduce((a, b) => score(a) >= score(b) ? a : b)
  const conflicts = first && remaining.slice(1).filter(item => overlaps(first, item))
  return <Lab title="沿着一种选法试下去">
    <div className={s.hint}>按开场顺序，每次只决定一场。退一步可以改刚才的选择。</div>
    <div className={s.result} role="status">
      <b>已选 {score(tickets)} 分</b>&emsp;{first && !tickets.length ? '还没选票' : names(tickets)}
      <div>{first ? '待选　' + names(remaining) : '这条路走完了。'}</div>
      {first && <div>{clock(first.start)}–{clock(first.end)}&emsp;{first.name} {first.points} 分。
        {conflicts.length > 0 && '看了就跳过' + names(conflicts) + '。'}</div>}
    </div>
    <div className={s.controls}>
      {first && <>
        <Button onClick={() => set([...choices, true])}>看{first.name}</Button>
        <Button onClick={() => set([...choices, false])}>不看{first.name}</Button>
      </>}
      <Button disabled={!choices.length} onClick={() => set(choices.slice(0, -1))}>退一步</Button>
      <Button disabled={!choices.length} onClick={() => set([])}>重来</Button>
    </div>
    {first && <details key={choices.join()} className={s.check}>
      <summary>试完这条路余下的排法</summary>
      <div>共 {options.length} 种，连同已选的票，最高 {score(tickets) + score(best)} 分。</div>
      <b>{names([...tickets, ...best])}</b>
    </details>}
  </Lab>
}

const values = ['6 分', '7 分', '8 分'] as const

export function Scores() {
  const [points, change] = useState<typeof values[number]>('8 分')
  const shows = program.map(show => show.name === '民谣' ? { ...show, points: parseInt(points) } : show)
  const rows = bestFrom(shows)
  const [first] = rows
  return <Lab title="从这一行起，最多还能拿几分？">
    <Choices label="民谣" value={points} options={values} onChange={change}/>
    <div className={s.hint}>从下往上读。每行给分数更高的一边画线。两边一样高，就都画线。</div>
    <div className={s.ledger}>
      <div><span>从这里起</span><span>看</span><span>不看</span><span>最高</span></div>
      {rows.map(({ show, next, take, skip, best }) => <div key={show.name}>
        <span>{show.name}</span>
        <span data-win={take === best}>{show.points} + {rows[next]?.best ?? 0}</span>
        <span data-win={skip === best}>{skip}</span>
        <b>{best}</b>
      </div>)}
    </div>
    <div className={s.result} role="status">
      <b>{first.best} 分</b>&emsp;{first.take === first.skip ? '看不看话剧都行' : first.take > first.skip ? '从话剧开始' : '从魔术开始'}
      <div>看话剧 {first.take} 分，不看话剧 {first.skip} 分。</div>
    </div>
  </Lab>
}
