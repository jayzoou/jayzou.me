import { useState } from 'react'

const source = [1, 1, 2, 2, 3, 4, 4]

function withCopy(list: readonly number[]) {
  let comparisons = 0
  const result: number[] = []
  for (const value of list) {
    let seen = false
    for (const kept of result) {
      comparisons++
      if (kept === value) { seen = true; break }
    }
    if (!seen) result.push(value)
  }
  return { comparisons, result }
}

function inPlace(list: number[]) {
  let comparisons = 0
  let slow = 0
  for (let fast = 1; fast < list.length; fast++) {
    comparisons++
    if (list[fast] !== list[slow]) {
      slow++
      list[slow] = list[fast]
    }
  }
  list.length = slow + 1
  return { comparisons, result: [...list] }
}

export default function TwoPointers({ stage }: { stage: 'initial' | 'challenge' | 'compare' }) {
  const [ran, setRan] = useState(false)
  const copied = ran ? withCopy(source) : undefined
  const inplace = ran && stage === 'compare' ? inPlace([...source]) : undefined

  return <section className="lesson-panel lesson-experiment" aria-label="有序列表去重">
    <p>有序列表：1、1、2、2、3、4、4。{stage === 'initial'
      ? '目标：去掉重复，留下 1、2、3、4。'
      : '列表组件和导出功能共享这一份数组，要求原地去重。'}</p>
    <div className="lesson-controls"><button type="button" onClick={() => setRan(true)}>跑一遍去重</button></div>
    <div role="status" aria-atomic="true">
      {copied ? <div className="lesson-trace">
        <div role="group" aria-label={stage === 'compare' ? '改写前' : '新数组去重'}>
          <strong>{stage === 'compare' ? '改写前：新数组' : '新数组去重'}</strong>
          <dl>
            <div className="lesson-experiment-primary"><dt>includes 比较</dt><dd>{copied.comparisons} 次</dd></div>
            <div><dt>去重结果</dt><dd>{copied.result.join('、')}</dd></div>
            <div><dt>原数组</dt><dd>{stage === 'initial' ? '未改动' : '7 项，仍有重复'}</dd></div>
            <div><dt>额外数组</dt><dd>1 个</dd></div>
          </dl>
        </div>
        {inplace && <div role="group" aria-label="改写后">
          <strong>改写后：快慢指针</strong>
          <dl>
            <div className="lesson-experiment-primary"><dt>相邻比较</dt><dd>{inplace.comparisons} 次</dd></div>
            <div><dt>原数组</dt><dd>{inplace.result.join('、')}（原地生效）</dd></div>
            <div><dt>额外数组</dt><dd>0 个</dd></div>
          </dl>
        </div>}
      </div> : <p>等待运行</p>}
    </div>
  </section>
}