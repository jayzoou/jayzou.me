import { useState } from 'react'

type Op = '圆' | '方' | '三角'

function StackModel({ discard, showRedo }: { discard: boolean; showRedo: boolean }) {
  const [history, setHistory] = useState<Op[]>([])
  const [redo, setRedo] = useState<Op[]>([])

  const draw = (op: Op) => {
    setHistory([...history, op])
    if (!discard) setRedo([])
  }
  const undo = () => {
    if (!history.length) return
    const last = history[history.length - 1]
    setHistory(history.slice(0, -1))
    if (!discard) setRedo([...redo, last])
  }
  const redoOp = () => {
    if (discard || !redo.length) return
    const last = redo[redo.length - 1]
    setRedo(redo.slice(0, -1))
    setHistory([...history, last])
  }

  return <>
    <div className="lesson-controls">
      {(['圆', '方', '三角'] as const).map(op =>
        <button type="button" key={op} onClick={() => draw(op)}>画{op}</button>)}
      <button type="button" onClick={undo}>撤销一步</button>
      {showRedo && <button type="button" onClick={redoOp}>重做一步</button>}
    </div>
    <div className="lesson-controls" aria-hidden="true">
      {history.map((op, index) => <svg width="32" height="32" key={index} viewBox="0 0 32 32" stroke="currentColor" fill="none" strokeWidth="2">
        {op === '圆' ? <circle cx="16" cy="16" r="13"/> : op === '方' ? <rect x="4" y="4" width="24" height="24"/> : <path d="M16 3L30 28H2Z"/>}
      </svg>)}
    </div>
    <dl>
      <div className="lesson-experiment-primary"><dt>画布</dt><dd>{history.join('、') || '空'}</dd></div>
      <div><dt>历史栈顶</dt><dd>{history[history.length - 1] ?? '空'}</dd></div>
      {showRedo && <div><dt>重做栈</dt><dd>{discard ? '撤销时已丢弃' : (redo.join('、') || '空')}</dd></div>}
    </dl>
  </>
}

export default function UndoRedo({ stage }: { stage: 'initial' | 'challenge' | 'compare' }) {
  return <section className="lesson-panel lesson-experiment" aria-label="撤销重做栈">
    <p>{stage === 'initial'
      ? '在画布上画几个图形，再撤销。看画布和历史栈怎么变。'
      : '画圆、画方，撤销一步，再重做一步。看重做能不能把方形找回来。'}</p>
    {stage === 'compare' ? <div className="lesson-trace">
      <div role="group" aria-label="改写前">
        <strong>改写前：撤销即丢弃</strong>
        <StackModel discard showRedo />
      </div>
      <div role="group" aria-label="改写后">
        <strong>改写后：两个栈</strong>
        <StackModel discard={false} showRedo />
      </div>
    </div> : <StackModel discard={stage === 'challenge'} showRedo={stage !== 'initial'} />}
  </section>
}