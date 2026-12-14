import { useState } from 'react'

const frames = [
  ['公司 1', '先数直属公司的人'],
  ['公司 1 → 技术部 1', '公司等技术部'],
  ['公司 1 → 技术部 1 → 前端组 2', '前端组没有下级'],
  ['公司 1 → 技术部 3', '前端组返回 2，技术部加到 3'],
  ['公司 1 → 技术部 3 → 后端组 3', '后端组没有下级'],
  ['公司 1 → 技术部 6', '后端组返回 3，技术部加到 6'],
  ['公司 7', '技术部返回 6，公司加到 7'],
  ['公司 7 → 产品部 2', '产品部没有下级'],
  ['公司 9', '产品部返回 2，公司加到 9'],
  ['空', '公司返回 9，统计完成'],
]
export default function Calls() {
  const [step, setStep] = useState(0)
  return <section className="lesson-panel" aria-label="调用栈" data-knowledge-exclude="">
    <div className="lesson-controls">
      <button disabled={!step} onClick={() => setStep(step - 1)}>上一步</button>
      <button disabled={step === frames.length - 1} onClick={() => setStep(step + 1)}>下一步</button>
    </div>
    <div role="status"><p>调用栈&emsp;{frames[step][0]}</p>{frames[step][1]}</div>
  </section>
}
