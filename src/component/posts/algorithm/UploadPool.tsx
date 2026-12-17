import { useState, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import './order.css'

const times = [8, 2, 3, 4, 4, 2, 5, 3, 6, 2, 4, 7, 3, 5, 4, 6, 2, 3, 4, 2]
const modes = ['空位就补', '整批等齐'] as const

function schedule(count: number, limit: number, batch: boolean) {
  const slots = Array<number>(limit).fill(0)
  const jobs = times.slice(0,count).map((seconds, index) => {
    if (batch && index % limit === 0) slots.fill(Math.max(...slots))
    const slot = batch ? index % limit : slots.indexOf(Math.min(...slots))
    const start = slots[slot]
    const end = start + seconds
    slots[slot] = end
    return { id: String.fromCharCode(65+index), start, end, slot }
  })
  const events = [0, ...new Set(jobs.map(job => job.end).sort((a,b) => a-b))]
  return { jobs, events, total: Math.max(...slots) }
}
type Job = ReturnType<typeof schedule>['jobs'][number]
const names = (jobs: Job[]) => jobs.map(j => j.id).join('、')

export default function UploadPool({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(6)
  const [mode, select] = useState<typeof modes[number]>(modes[0])
  const [limit, setLimit] = useState(3)
  const [fail, setFail] = useState(false)
  const pool = schedule(count, limit, false)
  const batch = schedule(count, limit, true)
  const refill = mode === modes[0]
  const { jobs, events, total } = refill ? pool : batch
  const player = usePlayer(events.length-1)
  const now = events[player.index]
  const ending = jobs.filter(j => j.end === now)
  const starting = jobs.filter(j => j.start === now)
  const waiting = jobs.filter(j => j.start > now)
  const running = jobs.filter(j => j.start <= now && j.end > now)
  const failed = (j: Job) => fail && j.id === 'B' && j.end <= now
  const finished = jobs.filter(j => j.end <= now).sort((a,b) => a.end-b.end)
  const reason = ending.map(j => j.id + (failed(j) ? ' 失败' : ' 完成')).join('、')
  const scale = Math.max(batch.total, pool.total)
  const percent = (seconds: number) => seconds / scale * 100 + '%'
  return <>
    <Lab title="上传时间线">
      <Pick label="调度方式" options={modes} value={mode} change={value => {
        const next = value === modes[0] ? pool : batch
        player.go(next.events.filter(t => t <= now).length-1)
        select(value)
      }}/>
      <div className="ao-clock"><strong>第 {now} 秒</strong><span>上传中 {running.length} · 排队 {waiting.length}</span></div>
      <div className="ao-chart" data-dense={count === 20 && limit === 1} aria-label="各上传窗口的时间安排" role="group">
        {Array.from({length:limit},(_,i) => <div className="ao-lane" key={i}>
          {jobs.filter(j => j.slot===i).map(j => <div key={j.id} title={j.id+' · '+j.start+'–'+j.end+' 秒'}
            style={{left:percent(j.start),width:percent(j.end-j.start)}}
            data-phase={failed(j) ? 'error' : j.end<=now ? 'done' : j.start<=now ? 'busy' : 'later'}>
            <span>{j.id}</span><span className="sr-only">窗口 {i+1}，{j.start}–{j.end} 秒</span>
          </div>)}
        </div>)}
        <i style={{left:percent(now)}}/>
      </div>
      <div className="ao-axis"><span>0 秒</span><span>{scale} 秒</span></div>
      <div className="ax-status" role="status">
        <strong>{!now ? names(starting)+' 开始上传' : reason}</strong>
        {!now ? '有文件传完后，谁能接上？' :
          player.done ? '全部结束，'+(fail ? 'B 失败，其余成功。' : '所有文件成功。') :
          starting.length ? names(starting)+' 立即补位。' :
          waiting.length ? waiting[0].id+' 还要等 '+(waiting[0].start-now)+' 秒，空位暂时闲着。' : '都已开始，等待最后的上传。'}
      </div>
      <Player player={player}/>
      <Slider label="并发上限" min={1} max={6} value={limit} change={value => {setLimit(value); player.go(0)}}/>
      <div className="al-versus">
        <div>整批等齐<b>{batch.total} 秒</b></div>
        <div>空位就补<b>{pool.total} 秒</b></div>
      </div>
      <div className="ao-options">
        <label><input type="checkbox" checked={fail} onChange={() => setFail(!fail)}/>让 B 失败</label>
        <button className="ax-swap" onClick={() => {setCount(count===6 ? 20 : 6); player.go(0)}}>
          {count===6 ? '换成 20 个文件' : '换回 6 个文件'}
        </button>
      </div>
      <div className="ao-results">
        <span>结束顺序</span><div>{finished.map(j => <b key={j.id} data-error={failed(j)} title={failed(j) ? j.id+' 失败' : undefined}>{j.id}</b>)}{!finished.length && '等待第一个结果'}</div>
        <span>按原位写</span><div>{jobs.map(j => <b key={j.id} data-error={failed(j)} data-empty={j.end>now}>{j.end<=now ? j.id : '·'}</b>)}</div>
      </div>
      <div className="al-note">总计 {total} 秒。模拟耗时固定，文件之间不抢带宽。{fail && '橙色表示失败。'}</div>
    </Lab>
    <Source line={!refill ? undefined : !now ? 5 : ending.some(failed) ? 11 : 9}>{children}</Source>
  </>
}
