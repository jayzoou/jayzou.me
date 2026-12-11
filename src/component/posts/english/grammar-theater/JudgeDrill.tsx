import { useState } from 'react'
import ContentReveal from '../../../ContentReveal'
import type { JudgeItem } from './drills'

export default function JudgeDrill({ items, label }: { items: readonly JudgeItem[]; label: string }) {
  const [itemIndex, setItemIndex] = useState(0)
  const [chosen, setChosen] = useState<string>()
  const [finished, setFinished] = useState(false)
  const item = items[itemIndex]

  function nextItem() {
    if (itemIndex + 1 >= items.length) {
      setFinished(true)
      return
    }
    setItemIndex(value => value + 1)
    setChosen(undefined)
  }

  if (finished) return <section className="lesson-panel judge-drill" aria-label={label}>
    <p><strong>{items.length} 句判断完成。</strong>回到正文核对线索小结，再进入下一幕。</p>
  </section>

  return <section className="lesson-panel judge-drill" aria-label={label}>
    <p className="bench-progress">第 {itemIndex + 1} / {items.length} 句</p>
    <p className="judge-sentence">{item.sentence}</p>
    {item.note && <p className="bench-feedback">{item.note}</p>}
    <div className="lesson-choices">
      {item.options.map(option => <button type="button" key={option.value} aria-pressed={option.value === chosen}
        disabled={!!chosen} data-verdict={chosen ? (option.value === item.answer ? 'right' : option.value === chosen ? 'wrong' : undefined) : undefined}
        onClick={() => setChosen(option.value)}>{option.label}</button>)}
    </div>
    {chosen && <ContentReveal animation="disclosure">
      <p className="bench-feedback" data-tone={chosen === item.answer ? 'ok' : 'error'} role="status">
        {chosen === item.answer ? '判断正确。' : '再想想——正确答案是另一个。'}
      </p>
      <p>{item.explanation}</p>
      <div className="lesson-controls"><button type="button" onClick={nextItem}>{itemIndex + 1 >= items.length ? '完成判题' : '下一句'}</button></div>
    </ContentReveal>}
  </section>
}