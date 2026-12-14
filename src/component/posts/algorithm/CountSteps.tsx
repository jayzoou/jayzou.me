import { useState } from 'react'

export default function CountSteps() {
  const [step, setStep] = useState(0)
  const products = [1, 2, 3, 4]
  const trace = products.flatMap(id => products.slice(0, id).map(item => ({ id, item })))
  const current = trace[step - 1]
  return <section className="lesson-panel" aria-label="逐次比较" data-knowledge-exclude="">
    <ol className="algorithm-prices" aria-label="商品表">
      {products.map(id => <li key={id} data-state={id === current?.item ? 'selected' : undefined}>{id}</li>)}
    </ol>
    <div className="lesson-controls">
      <button disabled={step === trace.length} onClick={() => setStep(step + 1)}>比较一次</button>
      <button onClick={() => setStep(0)}>重来</button>
    </div>
    <p role="status">{current && <>找 {current.id} 号，看到 {current.item} 号。{current.id === current.item ? '找到了。' : '继续找。'}</>}
      map 回调 {current?.id ?? 0} 次，编号比较 {step} 次。</p>
  </section>
}
