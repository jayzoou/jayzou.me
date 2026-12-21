import { useState } from 'react'
import { animals, clues, cluePosition, nouns, pronoun, prompt, read, words } from '../../../../lib/lab/attention'
import { Choices, Lab, Pair, Percent } from './Lesson'
import s from './Attention.module.css'

const fish = 2
const fridge = 4
const line = prompt()
const targets = [pronoun, cluePosition, line.length - 1]
const labels = ['它', '下一块', '说的是']

function contextHint(where: number, left: boolean) {
  if (where === 1) return '这一格能用上左边的名词，也能看见自己。'
  if (where === 2) return '末尾都写着「说的是」。再改几个字试试。'
  return left ? '差别来自左边的泥鳅。换右边，蓝条不动。' : '换到下一块，看看哪儿开始不同。'
}

// Each strip has the same scale and a zero at its center.
function Strips({ vector }: { vector: Float64Array }) {
  return <span className={s.strips} role="img" aria-label={Array.from(vector, n => n.toFixed(3)).join('，')}>
    {Array.from(vector, (n, i) => <span key={i}>
      <i data-negative={n < 0} style={{ left: 50 + Math.min(0, n) * 15 + '%', width: Math.abs(n) * 15 + '%' }} />
    </span>)}
  </span>
}

export function Prefix() {
  const [where, select] = useState(0)
  const [left, changeLeft] = useState(false)
  const [right, changeRight] = useState(false)
  const end = targets[where]
  const current = prompt(Number(right), left ? animals.indexOf('泥鳅') : 0)
  return <Lab title="同一个「它」" action="改左边或右边">{w => {
    const pairs = [line, current].map(ids => read(w, ids).first[end].message)
    const same = pairs[0].every((n, i) => n === pairs[1][i])
    return <>
      <div className={s.row}><strong>第一层，盯住哪一格？</strong><small>灰底看不见</small></div>
      <Choices label="查看位置" options={labels} index={where} select={select} />
      <div className={s.paper}>
        {[line, current].map((ids, row) => <div key={row} className={s.fragment}>
          <div>{ids.map((id, i) => <span key={i}>
            {i === pronoun - 1 && <br className={s.wrap} />}
            <span data-future={i > end} data-focus={i === end} data-edited={line[i] !== id}>{words[id]}</span>
          </span>)}</div>
          <div className={s.row}><small>{row === 0 ? '原句' : '试一试'}</small><Strips vector={pairs[row]} /></div>
        </div>)}
      </div>
      <div className={s.choices}>
        <button type="button" onClick={() => changeLeft(!left)}>{left ? '左边换回鱼' : '左边换泥鳅'}</button>
        <button type="button" onClick={() => changeRight(!right)}>{right ? '右边换回还活着' : '右边换没插电'}</button>
      </div>
      <div aria-live="polite">
        {!left && !right ? '蓝条画的是收到的两个数，别把它们当成答案的概率。先只换右边。' : <>
          <b>跟原句比，{same ? '两个数都没变。' : '收到的数变了。'}</b>
          {contextHint(where, left)}
        </>}
      </div>
      <details className={s.detail}>
        <summary>看看两根蓝条对应的数</summary>
        <small>一根条表示一个数。中线是零，负数向左，正数向右。</small>
        {pairs.map((pair, i) => <div key={i} className={s.row}>
          <span>{i ? '试一试' : '原句'}</span><Pair vector={pair} />
        </div>)}
      </details>
    </>
  }}</Lab>
}

type Model = ReturnType<typeof read>

function Calculation({ ids, model }: { ids: number[]; model: Model }) {
  const [layer, select] = useState(0)
  const row = model.first[cluePosition]
  const clue = words[ids[cluePosition]]
  const { answer, probabilities, winner } = model
  return <details className={s.detail}>
    <summary>核对 Q、K、V 和两层的分数</summary>
    <Choices label="核对哪一层" options={['第一层取数', '第二层填空']} index={layer} select={select} />
    {layer === 0 ? <>
      <div className={s.row}><span>「{clue}」的 Q</span><Pair vector={row.query} /></div>
      {[fish, fridge].map(pos => <div className={s.match} key={pos}>
        <div className={s.row}><span>「{words[ids[pos]]}」用的 K</span><Pair vector={model.clueKeys[pos]} /></div>
        <div className={s.row}><span>「{words[ids[pos]]}」用的 V</span><Pair vector={model.clueValues[pos]} /></div>
      </div>)}
      <div className={s.match}>
        {Array.from(row.weights, (p, i) => <div className={s.stats} key={i}>
          <span>{words[ids[i]]}</span><span>{row.raw[i].toFixed(3)} 分</span><span><Percent x={p} /></span>
        </div>)}
      </div>
      <div className={s.row}><span>合起来收到</span><Pair vector={row.message} /></div>
    </> : <>
      <div className={s.row}><span>「{clue}」收到</span><Pair vector={row.message} /></div>
      <small>连同「{clue}」一起算出新的 K 和 V。「说的是」从这儿取了 <Percent x={answer.weights[cluePosition]} />。</small>
      <div className={s.scores}>
        <small>答案</small><small>这里的 V</small><small>合起来</small><small>概率</small>
      </div>
      {nouns.map((name, i) => <div className={s.scores} data-winner={i === winner} key={name}>
        <span>{name}</span><span>{model.values[cluePosition][i].toFixed(2)}</span>
        <span>{answer.message[i].toFixed(2)} 分</span><span><Percent x={probabilities[i]} /></span>
      </div>)}
      <small>「合起来」算上了全部 11 处。每处的分数先乘自己的份额，再按列出的答案分别相加。</small>
    </>}
  </details>
}

function Comparison({ original, current }: { original: Model; current: Model }) {
  return <div className={s.paper} aria-live="polite" aria-atomic="true">
    <div className={s.compare}>
      <small>对照</small><small>从鱼取</small><small>收到的两个数</small><small>填空</small>
    </div>
    {[original, current].map(({ first, winner }, i) => <div className={s.compare} key={i}>
      <span>{i ? '这回' : '原样'}</span>
      <span><Percent x={first[cluePosition].weights[fish]} /></span>
      <Strips vector={first[cluePosition].message} />
      <b>{nouns[winner]}</b>
    </div>)}
    <div className={s.row}>
      <strong>第二层 · 说的是 <b>{nouns[current.winner]}</b></strong>
      <span>概率 <Percent x={current.probabilities[current.winner]} /></span>
    </div>
  </div>
}

function workshopHint(keys: boolean, value: number, clue: number) {
  if (keys) return clue ? '份额跟 K 对调，V 没动。换回「还活着」，再试「换 V」。' :
    '九成七跟 K 走，V 没动。冰箱的数配上「还活着」，竟算出了泥鳅。点「换 V」会先还原 K。'
  if (!value) return clue ? '这回冰箱得分高。换回「还活着」，试试交换 K。' :
    '先交换 K。鱼分到的九成七，会跟着 K 走吗？'
  if (clue) return '鱼只分到 0.09%，还是填冰箱。切回「还活着」呢？'
  return 'K 已还原，份额和原样相同。句子里可没写' + animals[value] + '。再试「没插电」。'
}

export function Workshop() {
  const [clue, choose] = useState(0)
  const [experiment, select] = useState(0)
  const [loan, borrow] = useState(1)
  const keys = experiment === 1
  const value = experiment === 2 ? loan : 0
  const ids = prompt(clue)
  return <Lab title="分清 Q、K、V" action="试试交换 K">{w => {
    const original = read(w, ids)
    const model = keys ? read(w, ids, { exchangeKeys: true }) : value ? read(w, ids, { substitute: value }) : original
    const p = model.first[cluePosition].weights
    return <>
      <div className={s.cue}>
        <span>阿橘把鱼放进了冰箱，发现它</span>
        <Choices label="换线索" options={clues} index={clue} select={choose} />
      </div>
      <Choices label="和原样比，只改一项" options={['原样', '交换 K', '换 V']} index={experiment}
        select={i => { select(i); if (i === 2 && experiment !== i) borrow(1) }} />
      <div className={s.paper}>
        <div className={s.row}>
          <strong>第一层 ·「{clues[clue]}」的 Q</strong>
          <small>另七处 <Percent x={1 - p[fish] - p[fridge]} /></small>
        </div>
        <div className={s.route}><small>位置</small><small>用谁的 K</small><small>取多少</small><small>送谁的 V</small></div>
        {[fish, fridge].map(pos => {
          const key = keys ? (pos === fish ? fridge : fish) : pos
          const sender = pos === fish ? animals[value] : words[ids[pos]]
          return <div key={pos} className={s.route} aria-label={words[ids[pos]] + '这一行'} role="group">
            <span>{words[ids[pos]]}</span>
            <span data-change={keys}>{words[ids[key]]}</span>
            <span className={s.share}><Percent x={p[pos]} /><i style={{ width: 100 * p[pos] + '%' }} /></span>
            <span data-change={pos === fish && !!value}>{sender}</span>
          </div>
        })}
      </div>
      <Comparison original={original} current={model} />
      <div aria-live="polite">{workshopHint(keys, value, clue)}</div>
      {experiment === 2 && <div className={s.cue}>
        <small>借谁的 V</small>
        <Choices label="鱼送谁的 V" options={animals} index={value} select={borrow} />
      </div>}
      <Calculation model={model} ids={ids} />
    </>
  }}</Lab>
}
