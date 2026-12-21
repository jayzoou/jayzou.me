import { useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { pairs, track, type Swap } from '../../../../lib/lab/ticket'
import { Experiment } from '../../js-core/Reading'
import s from './Intuition.module.css'

const options: Swap[] = [0, 1, 2]

export function Scratchpad() {
  const [middle, change] = useState(2)
  const [swap, choose] = useState<Swap>(1)
  const actual = track(1, [0, swap])
  const result = track(middle, [swap])[1]
  const wrong = middle !== actual[1]
  return <Experiment>
    <section aria-label="改一笔草稿" className={'lesson-panel ' + s.lab}>
      <div className={s.header}><b>改一笔，答案会跟着变吗？</b><small>按交换规则演示</small></div>
      <div className={s.scratch}>
        <div>从 1 号柜出发，第一次换 1、2</div>
        <div className={s.row} role="group" aria-label="第一步的草稿">
          <span>草稿写</span>
          {[1, 2, 3].map(n => <button type="button" key={n} aria-pressed={n === middle}
            onClick={() => change(n)}>{n} 号</button>)}
        </div>
        <ArrowDown size={16} aria-hidden />
        <div className={s.row} role="group" aria-label="第二次交换">
          <span>再交换</span>
          {options.map(i => <button type="button" key={i} aria-pressed={i === swap}
            onClick={() => choose(i)}>{pairs[i].join('、')}</button>)}
        </div>
        <div role="status" className={s.deduction}>
          <span>{middle} 号{result === middle ? '不在这一对里，留在原处' : '在这一对里，换到 ' + result + ' 号'}</span>
          <div><span>照草稿算 <b>{result} 号柜</b></span><span>实际路线 <b>{actual.join(' → ')}</b></span></div>
        </div>
      </div>
      <div className={s.note}>{wrong ? '第一步该写 2。第二步照着错数算，结果也跟着错了。' :
        swap === 1 ? '只把草稿改成 1 号。再改回 2 号，只换第二次交换的两个柜子。' :
        '草稿还是 2。光改第二次交换，最后的柜号就变了。'}</div>
    </section>
  </Experiment>
}
