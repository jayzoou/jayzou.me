import './keep.css'

type CandidatesProps = {
  days: number[]
  values: readonly number[]
  stack?: boolean
}

export default function Candidates({ days, values, stack }: CandidatesProps) {
  const names = days.map(day => '第 ' + (day + 1) + ' 天 ' + values[day] + (stack ? ' 度' : ' 万'))
  return <div className="ak-list" role="group" aria-label={stack ? '等待升温的日期' : '候选队列'}>
    <small>{stack ? '栈底' : '队首'}</small>
    <div className="ak-track">
      {!days.length && <span>空</span>}
      {days.map((day,i) => <div key={day} className="ak-chip" data-focus={stack ? i === days.length - 1 : i === 0}
        aria-label={names[i]} role="img">
        <b>{values[day]}{stack && '°'}</b><small>第{day+1}天</small>
      </div>)}
    </div>
    <small>{stack ? '栈顶' : '队尾'}</small>
  </div>
}
