import { Flower2, Leaf, Pause, Play, Snowflake, Sun } from 'lucide-react'
import type { DeskEnvironment } from '../lib/deskEnvironment'
import { growthStages, moonAt, moonPhases } from '../lib/deskNature'
import DeskMoon from './DeskMoon'
import s from './DeskPreview.module.css'

// All four example months have 31 days, so picking a season preserves growth.
const seasons = [
  ['spring', '春', '03', Flower2], ['summer', '夏', '07', Sun],
  ['autumn', '秋', '10', Leaf], ['winter', '冬', '01', Snowflake],
] as const
const names = ['新月', '娥眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月']

// Find a real night close to the selected shape. Prefer this month, but a
// short February can skip a phase, so allow a few days either side.
function moonExample(day: string, index: number) {
  const month = day.slice(0, 7)
  const start = Date.parse(month + '-01T21:00:00+08:00')
  let best = Infinity
  let date = day
  for (let offset = -4; offset <= 34; offset++) {
    const now = start + offset * 86_400_000
    const candidate = new Date(now).toISOString().slice(0, 10)
    if (candidate < '1900-01-01' || candidate > '2199-12-31') continue
    const { degrees, phase } = moonAt(now)
    if (phase !== moonPhases[index]) continue
    const error = Math.abs(degrees - index * 45)
    const score = Math.min(error, 360 - error) + (candidate.startsWith(month) ? 0 : 45)
    if (score < best) {
      best = score
      date = candidate
    }
  }
  return date
}

export default function NaturePreview({ day, light, pick, playing, toggle }: {
  day: string; light: DeskEnvironment; pick: (date: string, showMoon?: boolean) => void
  playing: boolean; toggle: () => void
}) {
  const { season, growth, moon } = light
  if (!day || !moon) return null
  const label = names[moonPhases.indexOf(moon.phase)]
  return <div className={s.nature}>
    <div className={s.reading}>
      <span>{seasons.find(([key]) => key === season)?.[1]}季 · {growth.label} · {label} {Math.round(moon.lit * 100)}%</span>
      <button onClick={toggle} aria-pressed={playing}>
        {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
        {playing ? '暂停播放' : '播放整月'}
      </button>
    </div>
    <div className={s.choices} role="group" aria-label="四季">
      四季
      {seasons.map(([key, title, month, Icon]) => <button key={key} aria-pressed={season === key}
        onClick={() => pick(day.slice(0, 5) + month + day.slice(7))}><Icon size={15} aria-hidden />{title}</button>)}
    </div>
    <div className={s.choices} role="group" aria-label="月相">
      月相
      {moonPhases.map((phase, i) => <button key={phase} aria-label={names[i]} title={names[i]}
        onClick={() => pick(moonExample(day, i), true)} aria-pressed={phase === moon.phase}>
        {phase === 'new' ? '朔' : <svg width="19" height="19" viewBox="-10 -10 20 20" aria-hidden="true">
          <DeskMoon lit={(1 - Math.cos(i * Math.PI / 4)) / 2} waning={i > 4} />
        </svg>}
      </button>)}
    </div>
    <div className={s.choices} role="group" aria-label="绿植成长">
      绿植
      {growthStages.map(stage => <button key={stage.id} aria-pressed={stage.id === growth.id}
        onClick={() => pick(day.slice(0, 8) + String(stage.from).padStart(2, '0'))}>{stage.label}</button>)}
    </div>
  </div>
}
