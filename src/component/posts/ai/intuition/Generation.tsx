import { useMemo, useState } from 'react'
import { ArrowDown, CornerDownLeft } from 'lucide-react'
import { generate, percent, sentence, vocabulary } from '../../../../lib/lab/continuation'
import { Playback } from '../../../lab/Playback'
import { SentencePanel } from './SentencePractice'
import s from './Intuition.module.css'
import c from './Generation.module.css'

const examples = ['原句', '对调名字', '换成钥匙', '换个语序']
const stages = ['取信息', '合起来算', '分配概率', '接回前文']

function prompt(index: number) {
  const row = sentence(index === 1, index === 2)
  return index === 3 ? [row[0], row[3], row[4], row[2], row[5]] : row
}

function Trace({ weights, index }: { weights: Float64Array; index: number }) {
  const history = useMemo(() => generate(weights, prompt(index)), [weights, index])
  const [step, seek] = useState(0)
  const [playing, play] = useState(true)
  const last = history.length * stages.length
  const at = Math.min(last, step)
  const round = Math.max(0, Math.ceil(at / stages.length) - 1)
  const phase = at - round * stages.length
  const beforeItem = !index && at === 3 * stages.length + 1
  const { prefix, attention, hidden, probabilities, word } = history[round]
  const top = vocabulary.map((token, i) => ({ token, p: probabilities[i] })).sort((a, b) => b.p - a.p).slice(0, 3)
  const focus = attention.indexOf(Math.max(...attention))
  const written = history.slice(0, Math.floor(at / stages.length)).map(row => row.word)
  const reordered = index === 3
  const note = [
    '先猜猜逗号后面会写谁。下面把一次预测放慢。',
    beforeItem ? '已经写完「了」。猜下一块时，蓝线移到了电影票。' : '这一步，注意力权重最大的是第 ' + (focus + 1) + ' 块「' + prefix[focus] + '」。',
    '把取来的信息和最后一块的信息合起来，算出 16 个数。',
    '用这 16 个数给 14 个候选打分。这里只列前三个。',
    word === '。' ? (reordered ? '怎么成了小白？回看第一块，看看蓝线还指着谁。' : '写到了句号。试试「换个语序」，看它还认不认得收票的猫。') :
      reordered && round === 0 ? '第 5 块变成了逗号。切回「原句」，看同一位置原来是谁。' :
        '下一轮的开头会带上刚写下的「' + word + '」。' + (!index && round === 0 ? '再写两块试试。' : ''),
  ][phase]
  function position(n: number) {
    seek(n)
    if (n === stages.length || n === 3 * stages.length + 1) play(false)
  }
  function nextWord() {
    play(false)
    const end = (Math.floor(at / stages.length) + 1) * stages.length
    position(end === 3 * stages.length ? end + 1 : end)
  }
  return <>
    <div className={c.flow}>
      <div className={c.caption}>第 {round + 1} 块 · {phase === stages.length ? '刚写出「' + word + '」' : '准备写'}<span>从哪里取信息</span></div>
      <div className={c.tokens} aria-label="本轮输入">
        {prefix.map((token, i) => <span key={i} data-picked={phase > 0 && i === focus}>
          {token}
          <i style={{ width: (phase ? 100 * attention[i] : 0) + '%' }} />
          <small>{!phase ? '·' : attention[i] < .01 ? '<1%' : Math.round(attention[i] * 100) + '%'}</small>
        </span>)}
      </div>
      <div className={c.connector} aria-hidden><ArrowDown size={17} /></div>

      <div className={c.caption}>接下来写什么<span>概率最高的三块</span></div>
      <div className={c.ranking}>
        {top.map(({ token, p }, i) => <span key={i}>{phase >= 3 ? token : '？'}
          <small>{phase >= 3 ? percent(p) : '—'}</small>
        </span>)}
      </div>
    </div>
    <div className={c.written} aria-live="polite">
      <CornerDownLeft size={17} aria-hidden /> 已写下
      <b>{written.join('') || '＿'}</b>
      <small>共 {written.length} 块</small>
    </div>
    <div className={c.stages}>
      {stages.map((label, i) => <span key={label} aria-current={phase === i + 1 ? 'step' : undefined}>{label}</span>)}
    </div>
    <div className={c.hint}>{note}</div>
    <Playback label="逐块生成" step={at} last={last} seek={position} delay={1100} control={{ playing, play }} />
    <div className={s.tabs}>
      <button type="button" onClick={nextWord} disabled={at === last}>再写一块</button>
      <button type="button" onClick={() => { play(false); seek(at === last ? stages.length : last) }}>{at === last ? '回看第一块' : '看整句'}</button>
    </div>
    <details className={s.more}>
      <summary>看看中间算出的 16 个数</summary>
      {phase < 2 ? '走到「合起来算」，就能看到这轮算出的数。' : <>
        橙色是正数，蓝色是负数。这里保留两位小数。
        <div className={c.numbers}>{Array.from(hidden, (v, i) => <span key={i} data-plus={v > 0}>{v.toFixed(2)}</span>)}</div>
      </>}
    </details>
  </>
}

export function Generation() {
  const [index, change] = useState(0)
  return <SentencePanel label="一个词块怎样写出来" title="把一次接写放慢" action="回放第 60 轮" intro={
    <div className={s.note}>写出名字后，点两次「再写一块」。看蓝线移到哪儿，再试试「换个语序」。</div>
  }>{rounds => <div className={c.replay}>
    <div className={s.tabs + ' ' + c.examples} role="group" aria-label="改变开头">
      {examples.map((label, i) => <button type="button" key={label} aria-pressed={index === i}
        onClick={() => change(i)}>{label}</button>)}
    </div>
    <div className={c.prompt}>{prompt(index).join('')}<span>＿</span></div>
    <Trace weights={rounds[rounds.length - 1]} index={index} />
  </div>}</SentencePanel>
}
