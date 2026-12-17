import { useState } from 'react'
import { Lab, Pick, Player, Slider } from './Lab'
import { loading, schedule } from './timing'

function Tracks({ result }: { result: ReturnType<typeof schedule> }) {
  const [at, move] = useState(0)
  const { rows, end, first, broken, runs } = result
  const percent = (n: number) => (100 * n / end) + '%'
  const busy = runs.find(r => r.start <= at && at < r.end)
  const cart = runs.find(r => r.name === '购物车')
  const label = at < first ? '等待首屏…' : cart && cart.end <= at ? broken ? '价格未定义，购物车启动失败' : '阿橘汽水 · ¥12' : '阿橘汽水 · 等待价格'
  return <>
    <div className="br-screen" data-on={at >= first}>{label}</div>
    <div className="br-bars">
      {['解析', '样式表', '价格', '购物车', '执行'].map(row => <div key={row}>
        <small>{row}</small>
        <div>{rows.filter(r => r.label === row).map(r =>
          <i key={r.from} data-task={r.type} style={{ left: percent(r.from), width: percent(r.until - r.from) }} />)}
          <b style={{ left: percent(at) }}/><em style={{ left: percent(first) }} /></div>
      </div>)}
    </div>
    <div className="br-head"><small>当前 {at * 100} ms {busy && '· 正在执行' + busy.name}</small><small>◆ 首屏 {first * 100} ms</small></div>
    <Player step={at} setStep={move} end={end} label="加载进度" />
    <div className="br-status" role="status">执行顺序 · {runs.map(r => r.name).join(' → ')}<br />
      {broken ? '购物车先执行，读价格时数据还没准备好。' : '购物车能读到价格。'}</div>
  </>
}

export function Network() {
  const [mode, choose] = useState<typeof loading[number]>('普通脚本')
  const [css, style] = useState(6)
  const [data, change] = useState(14)
  const [cart, download] = useState(4)
  const [cost, run] = useState(2)
  return <Lab title="谁在等谁？" kind="时间线模拟">
    <Pick label="脚本方式" options={loading} value={mode} onPick={choose} />
    <Tracks key={[mode, css, data, cart, cost].join()} result={schedule(mode, css, data, cart, cost)} />
    <Slider label="CSS 下载" min={100} max={2200} step={100} value={css * 100} unit="ms" change={v => style(v / 100)} />
    <Slider label="价格下载" min={100} max={2200} step={100} value={data * 100} unit="ms" change={v => change(v / 100)} />
    <Slider label="购物车下载" min={100} max={2200} step={100} value={cart * 100} unit="ms" change={v => download(v / 100)} />
    <Slider label="每段执行" min={100} max={600} step={100} value={cost * 100} unit="ms" change={v => run(v / 100)} />
    <small>蓝色是 HTML 解析，绿色是下载，橙色是脚本执行。首屏机会标成虚线。改变参数可重新推演。</small>
  </Lab>
}

const modes = ['同步完成', '微任务完成', '拆成两次任务'] as const
function Frames({ mode }: { mode: typeof modes[number] }) {
  const [step, go] = useState(0)
  const split = mode === modes[2]
  const frames = ['顾客准备结账。', '点击后，把 DOM 改成「结算中」。',
    split ? '第一段任务结束，这次浏览器选择画一帧。' : mode === modes[1] ? '当前任务结束，先处理微任务。' : '当前函数还在执行。',
    '把 DOM 改成「完成」。', '浏览器呈现最新的画面。']
  const dom = step === 0 ? '提交订单' : step < 3 ? '结算中' : '完成'
  const screen = step === 4 ? '完成' : split && step >= 2 ? '结算中' : '提交订单'
  return <>
    <div className="br-pair">
      <div className="br-screen"><small>DOM 文字</small><b>{dom}</b></div>
      <div className="br-screen"><small>顾客看到</small><b>{screen}</b></div>
    </div>
    <div className="br-status" role="status">{frames[step]}</div>
    <Player step={step} setStep={go} end={4} label="提交进度" />
    <div className="br-row"><button className="br-action" onClick={() => go(step === 4 ? 0 : 4)}>{step === 4 ? '回到开头' : '提交订单'}</button></div>
    <small>已显示过 · 提交订单{split && step >= 2 && ' → 结算中'}{step === 4 && ' → 完成'}</small>
  </>
}

export function Screen() {
  const [mode, set] = useState<typeof modes[number]>('微任务完成')
  return <Lab title="消失的「结算中」" kind="慢动作模拟">
    <Pick label="完成时机" options={modes} value={mode} onPick={set} />
    <Frames key={mode} mode={mode} />
  </Lab>
}
