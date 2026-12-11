import { useState } from 'react'
import ContentReveal from '../../../ContentReveal'

interface SlotTask {
  meaning: string
  slots: readonly { name: string; options: readonly string[]; answer: string }[]
  explanation: string
}

// 例句照抄旋元佑《进阶文法》第二、四章名词短语与复合形容词（codeyu 社区数字化版）。
const slotTasks: readonly SlotTask[] = [
  {
    meaning: '那家卖花的店',
    slots: [
      { name: '限定词', options: ['that', 'a'], answer: 'that' },
      { name: '形容词位', options: ['flower', 'flowers'], answer: 'flower' },
      { name: '名词', options: ['shop', 'shops'], answer: 'shop' },
    ],
    explanation: '中间是形容词位：名词 flower 放进去就要视同形容词，英文形容词没有复数，所以用单数 flower。「那家」对应 that。',
  },
  {
    meaning: '一个五岁大的男孩',
    slots: [
      { name: '限定词', options: ['a', 'the'], answer: 'a' },
      { name: '形容词位', options: ['five-years-old', 'five-year-old'], answer: 'five-year-old' },
      { name: '名词', options: ['boy', 'boys'], answer: 'boy' },
    ],
    explanation: '形容词片语 five years old 放不进名词短语的窄位置，必须用连字符串成复合形容词单字，并去掉复数 -s：five-year-old。',
  },
  {
    meaning: '三家礼品店',
    slots: [
      { name: '限定词', options: ['three', 'a'], answer: 'three' },
      { name: '形容词位', options: ['gift', 'gifts'], answer: 'gift' },
      { name: '名词', options: ['shop', 'shops'], answer: 'shops' },
    ],
    explanation: '复数 -s 加在名词位：shops。形容词位的 gift 维持单数；a 不能与复数名词同现，「三家」用 three。',
  },
]

export default function SlotAssembly() {
  const [taskIndex, setTaskIndex] = useState(0)
  const [picked, setPicked] = useState<readonly (string | undefined)[]>([undefined, undefined, undefined])
  const [checked, setChecked] = useState(false)
  const [finished, setFinished] = useState(false)
  const task = slotTasks[taskIndex]
  const complete = picked.every(Boolean)
  const correct = checked && task.slots.every((slot, index) => picked[index] === slot.answer)

  function pick(slotIndex: number, value: string) {
    if (checked) return
    setPicked(previous => previous.map((current, index) => index === slotIndex ? value : current))
  }

  function nextTask() {
    if (taskIndex + 1 >= slotTasks.length) {
      setFinished(true)
      return
    }
    setTaskIndex(value => value + 1)
    setPicked([undefined, undefined, undefined])
    setChecked(false)
  }

  if (finished) return <section className="lesson-panel slot-assembly" aria-label="名词短语装配">
    <p><strong>三个短语装配完成。</strong>记住插槽规则：限定词交代「哪一个 / 几个」，形容词位永远单形，复数 -s 只加在名词位。</p>
  </section>

  return <section className="lesson-panel slot-assembly" aria-label="名词短语装配">
    <p className="bench-progress">第 {taskIndex + 1} / {slotTasks.length} 个 · 目标意思：{task.meaning}</p>
    <div className="slot-grid">
      {task.slots.map((slot, slotIndex) => <div key={slot.name} className="slot-column">
        <p className="slot-name">{slot.name}</p>
        <div className="lesson-choices">
          {slot.options.map(option => <button type="button" key={option} aria-pressed={picked[slotIndex] === option}
            disabled={checked} data-verdict={checked ? (option === slot.answer ? 'right' : picked[slotIndex] === option ? 'wrong' : undefined) : undefined}
            onClick={() => pick(slotIndex, option)}>{option}</button>)}
        </div>
      </div>)}
    </div>
    {!checked && <div className="lesson-controls">
      <button type="button" disabled={!complete} onClick={() => setChecked(true)}>装配核对</button>
    </div>}
    {checked && <ContentReveal animation="disclosure">
      <p className="bench-feedback" data-tone={correct ? 'ok' : 'error'} role="status">
        {correct ? `装配正确：${task.slots.map(slot => slot.answer).join(' ')}。` : '装配有误：对照每个插槽的规则再看一次。'}
      </p>
      <p>{task.explanation}</p>
      <div className="lesson-controls">
        {!correct && <button type="button" onClick={() => setChecked(false)}>再试一次</button>}
        <button type="button" onClick={nextTask}>{taskIndex + 1 >= slotTasks.length ? '完成装配' : '下一个短语'}</button>
      </div>
    </ContentReveal>}
  </section>
}