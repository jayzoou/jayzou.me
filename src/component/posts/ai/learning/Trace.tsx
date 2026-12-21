import { useState } from 'react'
import { compareB, practice, traceB, type Connection } from '../../../../lib/lab/catDoor'
import { Panel, Still } from './Pictures'
import s from './Learning.module.css'

const rows = practice(false)
const links = [['正常', 1], ['断开', 0], ['反接', -1]] as const
const signed = (x: number) => (x > 0 ? '+' : '') + x.toFixed(4)
const percent = (p: number) => (100 * p).toFixed(2) + '%'

function Path({ wire, reverse = false, outgoing = false }: { wire: Connection; reverse?: boolean; outgoing?: boolean }) {
  return <div className={s.wire} data-reverse={reverse} aria-hidden="true">
    {['红线', 'B', '出口', '扣分'].map((node, i) => <div key={node}>
      {i > 0 && <span data-cut={i === 2 && !wire} data-focus={i === (outgoing ? 2 : 1)}>
        <small>{i === 1 ? (outgoing ? '不动' : '调这里') : i === 2 ? (outgoing ? '调这里' : wire === 1 ? '正权重' : wire ? '负权重' : '断开') : ''}</small>
        {i === 2 && !wire ? '×' : reverse ? '←' : '→'}
      </span>}
      <b>{node}</b>
    </div>)}
  </div>
}

function Change({ name, value, scale }: { name: string; value?: number; scale: number }) {
  const direction = value === undefined ? '—' : value === 0 ? '不变' :
    (value > 0 ? '多扣 ' : '少扣 ') + Math.abs(value).toFixed(5)
  return <div className={s.balance}>
    {name}<span aria-hidden="true">{value !== undefined &&
      <i data-up={value > 0} style={{ width: Math.abs(value) / scale * 50 + '%' }} />}</span>
    <b>{direction}</b>
  </div>
}

const slopes = ['① 出口总分', '② B 的输出', '③ 红线权重']
type Stage = 'start' | 'estimate' | 'check'

function Trial({ wire }: { wire: Connection }) {
  const [stage, show] = useState<Stage>('start')
  const [amount, setAmount] = useState(0.1)
  const { before, loss, out, atB, incoming, exitFactor, inputFactor, probe } = traceB(rows[0], wire)
  const estimate = incoming * amount
  const test = stage === 'check' ? probe(amount) : null
  const reverse = stage === 'estimate'
  const scale = amount * 0.09
  return <>
    <div className={s.figure} aria-live="polite" aria-atomic="true">
      <Path wire={wire} reverse={reverse} />
      {reverse ? <>
        <div className={s.head}><strong>增加一点</strong><small>扣分怎么变 · 坡度</small></div>
        <div className={s.chain}>
          {[out, atB, incoming].map((slope, i) => <div key={i} className={s.slope}>
            <span>{slopes[i]}</span>
            <b>{slope < 0 ? '少扣' : slope > 0 ? '多扣' : '不变'}&emsp;{signed(slope)}</b>
          </div>)}
        </div>
      </> : <>
        <strong>{test ? '正着重算，只给红线的权重加 ' + amount : '先算一遍，红线没动'}</strong>
        <div>
          <div className={s.slope}><span>B 的输出</span>
            <b>{before.hidden[1].toFixed(3)}{test && ' → ' + test.after.hidden[1].toFixed(3)}</b></div>
          <div className={s.slope}><span>给阿橘的概率</span>
            <b>{percent(before.probability)}{test && ' → ' + percent(test.after.probability)}</b></div>
          <div className={s.slope}><span>扣分</span>
            <b>{loss.toFixed(4)}{test && ' → ' + test.loss.toFixed(4)}</b></div>
        </div>
      </>}
      <div>
        <Change name="倒推估计" value={stage === 'start' ? undefined : estimate} scale={scale} />
        <Change name="实际试验" value={test?.change} scale={scale} />
      </div>
      <small>{stage === 'start' ? '给红线的权重加 0.1，扣分会怎么变？先别拧。' :
        !test ? <>① × {exitFactor.toFixed(4)} 得 ②，② × {inputFactor.toFixed(4)} 得 ③。<br />
          估计扣分变化 ≈ {signed(incoming)} × {amount}</> :
          !wire ? 'B 变了，可出口收不到。两次算出来都是零。' :
            amount === 1 ? '一下拧得远了，沿途的坡也变了。' :
              wire > 0 ? '保留五位小数，两边一样。换成反接呢？' : '多扣了。走出一小步，估计和实测也可能差一点。'}</small>
    </div>
    <div className={s.actions}>
      <button type="button" className={s.primary} onClick={() => show(reverse ? 'check' : 'estimate')}>
        {reverse ? '真加 ' + amount + '，验一验' : test ? '再看倒推' : '倒着追'}
      </button>
      {test && wire !== 0 && <button type="button" onClick={() => {
        setAmount(amount === 1 ? 0.1 : 1)
        show('estimate')
      }}>改试 +{amount === 1 ? '0.1' : '1'}</button>}
      {stage !== 'start' && <button type="button" onClick={() => { show('start'); setAmount(0.1) }}>还原</button>}
    </div>
  </>
}

export function Trace() {
  const [wire, connect] = useState<Connection>(1)
  return <>
    <Still>
      <Path wire={1} reverse />
      <small>从扣分往回追。先算 B 多送一点会怎样，再算输入线能让 B 多送多少。</small>
    </Still>
    <Panel title="沿着 B 往回追">
      <div className={s.head}><strong>练习册第一张，阿橘</strong><small>训练前</small></div>
      <div className={s.actions} role="group" aria-label="B 到出口的连接">
        <small>B 到出口</small>
        {links.map(([name, sign]) => <button key={name} type="button" onClick={() => connect(sign)}
          aria-pressed={wire === sign}>{name}</button>)}
      </div>
      <Trial key={wire} wire={wire} />
    </Panel>
  </>
}

const groups = [rows.filter(row => row.label), rows.filter(row => !row.label), rows]
const changes = groups.map(group => compareB(group).change)
const biggest = Math.max(...changes.map(Math.abs))

export function Batch() {
  return <div className={s.still} role="group" aria-label="合看 24 张" data-knowledge-exclude>
    <Path wire={1} outgoing />
    <small>「B → 出口」加 0.01，每张平均扣分的变化</small>
    {['阿橘', '芝麻', '合起来'].map((name, i) =>
      <Change key={name} name={name} value={changes[i]} scale={biggest} />)}
  </div>
}
