import { useState } from 'react'

interface RestoreStep {
  text: string
  note: string
}

interface RestoreExample {
  id: string
  label: string
  steps: readonly [RestoreStep, RestoreStep, ...RestoreStep[]]
}

type RestoreExamples = readonly [RestoreExample, ...RestoreExample[]]

// 还原步骤依据旋元佑《进阶文法》第六章「大于、小于、等于」（codeyu 社区数字化版）例句推导。
const comparisonExamples: RestoreExamples = [
  {
    id: 'longer',
    label: 'longer than（大于）',
    steps: [
      { text: 'Unit 3 is longer than Unit 4.', note: '表面形态：六个词，看起来像单句。' },
      { text: 'Unit 3 is longer [than Unit 4 is].', note: '还原被省的动词：than 是从属连接词，引导副词子句；动词 is 与主句重复，可以省。' },
      { text: 'Unit 3 is longer [than Unit 4 is long].', note: '还原重复的比较点 long：比较句法要求从属子句中重复的比较点必须省略。' },
      { text: 'Unit 3 is long. / Unit 4 is not so long.', note: '拆成两个对称的 SVC 单句：比较就是两句补语叙述之间的「大于」关系。' },
    ],
  },
  {
    id: 'as',
    label: 'as … as（等于）',
    steps: [
      { text: 'Unit 4 is as boring as Unit 3.', note: '表面形态：第一个 as 是程度副词，修饰 boring；第二个 as 才是连接词。' },
      { text: 'Unit 4 is as boring [as Unit 3 is].', note: '还原被省的动词 is：副词子句修饰前面的程度副词 as。' },
      { text: 'Unit 4 is as boring [as Unit 3 is boring].', note: '还原重复的比较点 boring：两句在 boring 上有交集。' },
      { text: 'Unit 4 is boring. / Unit 3 is boring.', note: '拆成两个对称单句：「等于」就是两句叙述程度相同。' },
    ],
  },
]

export default function RestoreSlider({ examples = comparisonExamples, label = '比较句还原滑杆' }: {
  examples?: RestoreExamples
  label?: string
}) {
  const [exampleId, setExampleId] = useState(examples[0].id)
  const [step, setStep] = useState(0)
  const example = examples.find(item => item.id === exampleId) ?? examples[0]
  const current = example.steps[step]

  function switchExample(id: string) {
    setExampleId(id)
    setStep(0)
  }

  return <section className="lesson-panel restore-slider" aria-label={label}>
    {examples.length > 1 && <div className="lesson-choices">
      {examples.map(item => <button type="button" key={item.id} aria-pressed={item.id === exampleId}
        onClick={() => switchExample(item.id)}>{item.label}</button>)}
    </div>}
    <p className="judge-sentence restore-text">{current.text}</p>
    <div className="restore-controls">
      <button type="button" disabled={step === 0} onClick={() => setStep(value => value - 1)}>上一步</button>
      <input type="range" min={0} max={example.steps.length - 1} step={1} value={step}
        aria-label="还原步骤" aria-valuetext={`第 ${step + 1} 步，共 ${example.steps.length} 步`}
        onChange={event => setStep(Number(event.currentTarget.value))} />
      <button type="button" disabled={step === example.steps.length - 1} onClick={() => setStep(value => value + 1)}>下一步</button>
    </div>
    <p className="bench-progress">第 {step + 1} / {example.steps.length} 步</p>
    <p className="bench-feedback" data-tone="ok" role="status">{current.note}</p>
  </section>
}
