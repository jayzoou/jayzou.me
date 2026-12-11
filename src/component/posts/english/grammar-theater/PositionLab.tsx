import { useState } from 'react'

interface Placement {
  id: string
  label: string
  sentence: string
  reading: string
  tone: 'error' | 'ok'
}

// 自写例句，练习旋元佑《进阶文法》第五章讨论的副词修饰范围。
const placements: readonly Placement[] = [
  {
    id: 'end',
    label: '放句尾',
    sentence: 'Mia filmed the puppy playing in the yard quietly.',
    reading: '模棱两可：quietly 可能修饰 filmed（悄悄拍摄），也可能修饰 playing（安静地玩）。',
    tone: 'error',
  },
  {
    id: 'before-playing',
    label: '放 playing 前',
    sentence: 'Mia filmed the puppy quietly playing in the yard.',
    reading: '清楚但意思变了：quietly 描述小狗玩耍的方式。',
    tone: 'ok',
  },
  {
    id: 'before-verb',
    label: '放动词前',
    sentence: 'Mia quietly filmed the puppy playing in the yard.',
    reading: '清楚且保住原意：quietly 紧邻 filmed，描述米娅拍摄的方式。',
    tone: 'ok',
  },
]

export default function PositionLab() {
  const [placementId, setPlacementId] = useState('end')
  const placement = placements.find(item => item.id === placementId) ?? placements[0]

  return <section className="lesson-panel position-lab" aria-label="副词位置实验">
    <p className="bench-progress">把 quietly 放在三个位置，读出的意思一样吗？</p>
    <div className="lesson-choices">
      {placements.map(item => <button type="button" key={item.id} aria-pressed={item.id === placementId}
        onClick={() => setPlacementId(item.id)}>{item.label}</button>)}
    </div>
    <p className="judge-sentence">{placement.sentence}</p>
    <p className="bench-feedback" data-tone={placement.tone} role="status">{placement.reading}</p>
  </section>
}
