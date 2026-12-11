import { useState } from 'react'

interface SwapItem {
  before: string
  verb: string
  be: string
  after: string
}

// 例句照抄旋元佑《进阶文法》第一章「连缀动词」（codeyu 社区数字化版）。
const swapItems: readonly SwapItem[] = [
  { before: 'That purse ', verb: 'looks', be: 'is', after: ' pretty.' },
  { before: 'The question ', verb: 'seems', be: 'is', after: ' easy.' },
  { before: 'The actor ', verb: 'became', be: 'was', after: ' a big star.' },
]

export default function BeSwap() {
  const [itemIndex, setItemIndex] = useState(0)
  const [swapped, setSwapped] = useState(false)
  const item = swapItems[itemIndex]

  function nextItem() {
    setItemIndex(value => (value + 1) % swapItems.length)
    setSwapped(false)
  }

  return <section className="lesson-panel be-swap" aria-label="换 be 检验">
    <p className="judge-sentence">{item.before}<strong>{swapped ? item.be : item.verb}</strong>{item.after}</p>
    {swapped && <p className="bench-feedback" data-tone="ok" role="status">意思差不多——{item.verb} 只是各种各样的「是」，真正的叙述在后面的补语。这是 S + V + C。</p>}
    <div className="lesson-controls">
      <button type="button" aria-pressed={swapped} onClick={() => setSwapped(value => !value)}>{swapped ? '换回原动词' : '把动词换成 be'}</button>
      <button type="button" onClick={nextItem}>下一句</button>
    </div>
  </section>
}