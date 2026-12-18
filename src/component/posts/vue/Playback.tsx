import { Playback } from '../../lab/Playback'
import { useContext, useState } from 'react'
import { ExploreEntry } from '../../../lib/explore/entry'
import { Can } from './Can'
import { Choices, Lab } from './Controls'

export function Delivery() {
  const inspect = useContext(ExploreEntry)
  const [step, seek] = useState(0)
  const [playing, play] = useState(false)
  const [speed, changeSpeed] = useState(0)
  const [blocked, block] = useState(false)
  const [different, mismatch] = useState(false)
  const [counts, change] = useState([1, 1])
  const html = speed === 2 ? 5 : 2
  const js = speed === 1 ? 7 : 3
  const end = html + js + 1

  function reload(start = false) {
    change([1, 1])
    seek(0)
    play(start)
  }

  function lane(ssr: boolean) {
    const first = ssr ? html : 1
    const readyAt = first + js + 1
    const ready = !blocked && step >= readyAt
    const visible = ready || (ssr && step >= first)
    const id = Number(ssr)
    const value = counts[id] + Number(ssr && different && !ready)
    const status = ready ? '可交互' : step < first ? '等待 HTML' : blocked ? '脚本暂停' :
      step < readyAt - 1 ? '加载脚本' : ssr ? '接管中' : '渲染中'
    return <div className="vl-delivery">
      <div className="vl-row"><b>{ssr ? 'SSR' : 'CSR'}</b><small>{status}</small></div>
      <div className="vl-clock" aria-hidden="true">
        <span style={{ width: first / end * 100 + '%' }} />
        <span style={{ width: js / end * 100 + '%' }} />
        <i style={{ left: step / end * 100 + '%' }} />
      </div>
      <div className="vl-window">{visible ? <>
        <Can /><span>汽水 × {value}</span>
        <button disabled={!ready} aria-label={(ssr ? 'SSR' : 'CSR') + ' 加一'} onClick={() => change(counts.map((n, i) => i === id ? n + 1 : n))}>＋</button>
      </> : <small>{step < first ? '等待响应…' : '空壳 HTML'}</small>}</div>
    </div>
  }
  return <Lab title="首屏加载时间线">
    <Choices label="模拟条件" options={['正常', '脚本慢', '服务端慢']} value={speed} change={i => { changeSpeed(i); reload(true) }} />
    <div className="vl-row"><small>模拟时间 · {step * 100} ms</small><button className="vl-link" onClick={() => reload(true)}>重新加载 ↻</button></div>
    <div className="vl-pair">{lane(false)}{lane(true)}</div>
    <div className="vl-legend"><span>HTML</span><span>JavaScript</span><span>渲染或接管</span></div>
    <Playback step={step} last={end} seek={value => {
      if (value < step) change([1, 1])
      seek(value)
    }} control={{ play, playing }} label="模拟时间" delay={520} />
    <div className="vl-checks">
      <label><input type="checkbox" checked={blocked} onChange={() => { block(!blocked); reload(true) }} />停用脚本</label>
      <label><input type="checkbox" checked={different} onChange={() => { mismatch(!different); reload(true) }} />首屏数量不一致</label>
    </div>
    <div className="vl-note" aria-live="polite">{!step ? '点播放。试着找到已经看见汽水、却还点不了加号的时刻。' :
      step < html ? '服务端正在准备带商品的 HTML。' + (step >= 2 + js && !blocked ? '这次 CSR 已经能用了。' : '') :
        blocked ? '没有脚本，SSR 仍能展示商品，但加号没有事件处理函数。' :
          step < end ? 'SSR 已经显示了 ' + (different ? '2' : '1') + ' 罐。还在等客户端接管。' :
            different ? '接管时服务端写了 2 罐，客户端却从 1 罐开始。这里模拟文字被修正为 1 的情形。' :
              '现在两边都能加一了。换成「服务端慢」，看看谁先能用。'}</div>
    <button className="vl-link" onClick={e => inspect(e.currentTarget, 'article')}>拆开当前文章 ↗</button>
  </Lab>
}

const replay = [
  ['准备', '这次把一次点击放慢。点加号，或拖动下方滑块。'],
  ['点击', '浏览器把这个点击事件交给加号绑定的处理函数。'],
  ['处理事件', '处理函数执行 quantity.value++，它只负责改数量。'],
  ['修改数据', '数量已经从 1 变成 2。此刻读页面，还是一罐。'],
  ['通知', '数量被读过。Vue 找到了依赖它的计算和组件。'],
  ['排队', '组件更新进入调度队列，等同步代码执行完。'],
  ['渲染', '调用准备好的渲染函数，读取数量 2，算出小计 ¥24。'],
  ['新 VNode', '新描述中，数量写着 2，小计写着 ¥24。旧描述中是 1 和 ¥12。'],
  ['更新 DOM', 'patch 保留原来的商品行，修改两处文字。现在 nextTick 后能读到新 DOM。'],
  ['浏览器绘制', '浏览器在下一次渲染机会把变化画到屏幕上。你终于看到了两罐。'],
]

export function Replay() {
  const [step, seek] = useState(0)
  const [playing, play] = useState(false)
  const [why, explain] = useState(false)
  return <Lab title="一次点击的完整回放" className="vl-replay">
    <div className="vl-row">
      <div className="vl-drink"><Can /><b>阿橘汽水</b></div>
      <b>{step < 9 ? '1 罐 · ¥12' : '2 罐 · ¥24'}</b>
      <button className="vl-plus" aria-label="加一罐并回放" onClick={() => { seek(1); play(true) }}>＋</button>
    </div>
    <div className="vl-stats">
      <div><small>数量</small>{step >= 3 ? 2 : 1}</div>
      <div><small>新描述</small>{step >= 7 ? '¥24' : '—'}</div>
      <div><small>DOM</small>{step >= 8 ? '¥24' : '¥12'}</div>
    </div>
    <div className="vl-note" aria-live="polite"><b>{step} / 9 {replay[step][0]}</b><br />{replay[step][1]}</div>
    <Playback step={step} last={9} seek={seek} control={{ play, playing }} label="回放位置" delay={850} />
    <button className="vl-build" aria-expanded={why} onClick={() => explain(!why)}>模板编译为什么没亮？</button>
    {why && <p>打包时已经拿到了渲染函数。回放到第 6 步，直接把这份函数再用一次。</p>}
  </Lab>
}
