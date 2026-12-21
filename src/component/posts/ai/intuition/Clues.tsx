import { useState } from 'react'
import { Experiment } from '../../js-core/Reading'
import { Usher } from './Cinema'
import s from './Intuition.module.css'

export function CatDoor() {
  const [red, swap] = useState(false)
  const [weight, setWeight] = useState(8)
  return <Experiment>
    <section aria-label="给猫门调分" className={'lesson-panel ' + s.lab}>
      <div className={s.header}><b>得 7 分就开门</b><small>手写的打分办法</small></div>
      <div className={s.cats} aria-live="polite">
        {['阿橘', '芝麻'].map((name, i) => {
          const onRed = red === (i === 1)
          const score = (i ? 0 : 8) + (onRed ? weight : 0)
          return <div key={name}>
            <svg viewBox="225 -5 182 160" aria-hidden>
              <rect x="238" y="108" width="156" height="41" rx="12" fill={onRed ? '#cc5052' : '#447db7'}/>
              <Usher dark={i === 1} />
            </svg>
            <span>{name} · {onRed ? '红' : '蓝'}凳</span>
            <small>{i ? '0 + 0' : '3 + 5'} + {onRed ? weight : 0} = {score}</small>
            <b data-open={score >= 7}>{score >= 7 ? '开门' : '关门'}</b>
          </div>
        })}
      </div>
      <div className={s.header}>
        <button type="button" aria-pressed={red} onClick={() => swap(!red)}>交换凳子</button>
        <button type="button" className={s.quiet} onClick={() => { swap(false); setWeight(8) }}>恢复原样</button>
      </div>
      <label className={s.weight}>橘毛加 3 分，花纹加 5 分，红凳加 <b>{weight}</b> 分
        <input type="range" aria-label="红凳加分" min={0} max={10} value={weight}
          onChange={event => setWeight(event.currentTarget.valueAsNumber)} />
      </label>
      <div className={s.note} role="status">{red ? weight >= 7 ? '芝麻也进来了。把红凳的分数往左拖。' :
        '这两张照片都判对了。换回去还行吗？' : '先让两只猫换个座位。'}</div>
    </section>
  </Experiment>
}

const properties = ['薄纸片', '要冷藏', '能进影院']
const objects = [
  { name: '电影票', data: [1, 0, 1] },
  { name: '演唱会门票', data: [1, 0, 0] },
  { name: '明信片', data: [1, 0, 0] },
  { name: '鲜鱼', data: [0, 1, 0] },
]

export function Similarity() {
  const [cinema, setCinema] = useState(false)
  return <Experiment>
    <section aria-label="两张票有多像" className={'lesson-panel ' + s.lab}>
      <div className={s.header}><b>和电影票比一比</b><small>人为选的三个特征</small></div>
      <div className={s.tabs}>
        <button type="button" aria-pressed={!cinema} onClick={() => setCinema(false)}>怎么存放</button>
        <button type="button" aria-pressed={cinema} onClick={() => setCinema(true)}>能否进影院</button>
      </div>
      <div className={s.features}>
        <span />
        {properties.map((label, i) => <small key={label} data-focus={cinema === (i === 2)}>{label}</small>)}
        {objects.map(({ name, data }) => <div key={name}>
          <span>{name}</span>
          {data.map((n, i) => <span key={i} data-focus={cinema === (i === 2)} data-same={n === objects[0].data[i]}>{n}</span>)}
        </div>)}
      </div>
      <div className={s.note}>1 表示是，0 表示否。只看亮起的列，金色和电影票一样。</div>
      <div className={s.result} role="status">{cinema ? '拿着演唱会门票，过不了电影院的检票口。' :
        '这三样纸制品都能装进信封。鱼得赶紧搁冰箱。'}</div>
    </section>
  </Experiment>
}
