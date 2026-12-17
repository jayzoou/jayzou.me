import { useState, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import { weatherTrace } from './monotone'
import Candidates from './Candidates'

const samples = {
  '先降后升': [23, 21, 22, 24],
  '连续降温': [26, 25, 24, 23, 22, 21],
  '连续同温': [22, 22, 23],
}
type Sample = keyof typeof samples

function Forecast({ temps, today, waits, jump }: {
  temps: number[]; today: number; waits: number[]; jump: (day: number) => void
}) {
  const low = Math.min(...temps)
  const span = Math.max(3, Math.max(...temps) - low)
  const y = (value: number) => 66 - (value - low) / span * 34
  return <div className="ak-forecast" role="group" aria-label="点日期回到当天">
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      {temps.slice(1).map((value,i) => <line key={i} x1={(i+.5)*100/temps.length} x2={(i+1.5)*100/temps.length}
        y1={y(temps[i])} y2={y(value)} vectorEffect="non-scaling-stroke" strokeWidth="2"
        stroke={i < today ? 'var(--blue)' : '#82909d'} strokeDasharray={i < today ? undefined : '4 5'}/>)}
    </svg>
    {temps.map((temp,i) => <button key={i} aria-pressed={i === today} onClick={() => jump(i)}
      aria-label={'第 '+(i+1)+' 天 '+temp+' 度'} data-past={i<today}>
      <span style={{top:y(temp)+'%'}}><b>{temp}°</b></span>
      <small>第{i+1}天</small>
    </button>)}
    <div className="ak-waits" aria-label="各天等待天数">{waits.map((wait,i) =>
      <span key={i} data-found={!!wait}>{wait ? wait+' 天' : today === temps.length ? '0 天' : i<today ? '等待' : '—'}</span>
    )}</div>
  </div>
}

export default function Temperatures({ children, intro }: { children: ReactNode; intro: string }) {
  const [sample, select] = useState<Sample>('先降后升')
  const [finalTemp, change] = useState(24)
  const temps = [...samples[sample].slice(0,-1), finalTemp]
  const { frames, starts, comparisons, scans } = weatherTrace(temps)
  const player = usePlayer(frames.length-1, starts[temps.length-1])
  const { index, done, hint, go } = player
  const { today, pending, waits, resolved } = frames[index]
  const last = pending.at(-1)
  const warmer = last !== undefined && temps[today] > temps[last]
  const reason = last === undefined ? '栈里没人等，记下今天。'
    : temps[today] === temps[last] ? '同温不算升温，它们都得等。'
      : warmer ? '今天更暖，先回答栈顶那天。' : '今天更冷，前面的日子也得继续等。'

  function decide(pop: boolean) {
    if (pop === warmer) go(index+1)
    else go(index, reason)
  }
  return <>
    <Lab title="等待升温">
      <Forecast temps={temps} today={today} waits={waits} jump={day => go(starts[day])}/>
      <Candidates days={pending} values={temps} stack/>
      <div className="ax-status ak-status" role="status">
        <strong>{done ? '等待天数　'+waits.join('、') : '今天 '+temps[today]+'°'+(last === undefined ? '，栈是空的' : '，栈顶 '+temps[last]+'°')}</strong>
        {hint || (done ? '还没等到更暖的日子，填 0。' : resolved !== undefined
          ? '第 '+(resolved+1)+' 天等了 '+waits[resolved]+' 天。'+(pending.length ? '再看栈顶。' : '记下今天。')
          : last === undefined ? reason : '栈顶等到升温了吗？')}
      </div>
      <div className="al-actions ax-decide">
        <button disabled={done} onClick={() => decide(true)}>结束栈顶等待</button>
        <button disabled={done} onClick={() => decide(false)}>记下今天</button>
      </div>
      <Player player={player}/>
      <Pick label="气温走势" options={Object.keys(samples) as Sample[]} value={sample} change={value => {
        select(value)
        const data = samples[value]
        change(data[data.length-1])
        go(0)
      }}/>
      <Slider label="最后一天气温" value={finalTemp} min={19} max={28} change={value => {
        change(value)
        go(starts[temps.length-1])
      }}/>
      <div className="ak-tally" aria-label="整组数据的温度比较次数">
        <span>整组比较</span><span>逐日往后找 <b>{scans} 次</b></span><span>单调栈 <b>{comparisons} 次</b></span>
      </div>
    </Lab>
    <Source intro={intro} line={done ? 11 : resolved !== undefined ? 7 : warmer ? 5 : 9}>{children}</Source>
  </>
}
