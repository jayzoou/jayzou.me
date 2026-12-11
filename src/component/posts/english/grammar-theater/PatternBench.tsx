import { useState } from 'react'
import ContentReveal from '../../../ContentReveal'

type PatternId = 'SV' | 'SVO' | 'SVC' | 'SVOO' | 'SVOC'

const patternLabels: Record<PatternId, string> = {
  SV: 'S + V',
  SVO: 'S + V + O',
  SVC: 'S + V + C',
  SVOO: 'S + V + O + O',
  SVOC: 'S + V + O + C',
}

interface BenchItem {
  tokens: readonly { text: string; modifier?: boolean }[]
  pattern: PatternId
  probe?: { sentence: string; holds: boolean }
  explanation: string
}

// 例句照抄旋元佑《进阶文法》第一章「基本句型分辨」（codeyu 社区数字化版）。
const benchItems: readonly BenchItem[] = [
  {
    tokens: [{ text: 'The cat' }, { text: 'meowed' }, { text: 'pitifully', modifier: true }],
    pattern: 'SV',
    explanation: 'pitifully 是修饰动词的副词，可有可无。点掉后只剩两个主要元素，两元素句型只有 S + V 一种。',
  },
  {
    tokens: [{ text: 'The cat' }, { text: 'caught' }, { text: 'a mouse' }],
    pattern: 'SVO',
    probe: { sentence: 'The cat was a mouse.', holds: false },
    explanation: '三个元素只能是 S + V + O 或 S + V + C。把动词换成 be：The cat was a mouse. 意思和原句完全不同，所以 a mouse 不是补语，只能是宾语。',
  },
  {
    tokens: [{ text: 'The cat' }, { text: 'looked' }, { text: 'elegant' }],
    pattern: 'SVC',
    probe: { sentence: 'The cat was elegant.', holds: true },
    explanation: 'elegant 是形容词，形容词当不了宾语。换成 be 检验：The cat was elegant. 意思差不多，所以 elegant 是主语补语，句型是 S + V + C。',
  },
  {
    tokens: [{ text: 'The man' }, { text: 'fed' }, { text: 'the cat' }, { text: 'canned food' }],
    pattern: 'SVOO',
    probe: { sentence: 'The cat was canned food.', holds: false },
    explanation: '四个元素只能是 S + V + O + O 或 S + V + O + C。在第三、四元素中间加 be：The cat was canned food. 显然不通，所以 canned food 是第二个宾语（授与的东西）。',
  },
  {
    tokens: [{ text: 'The man' }, { text: 'called' }, { text: 'the cat' }, { text: '“Fatty”' }],
    pattern: 'SVOC',
    probe: { sentence: 'The cat was Fatty.', holds: true },
    explanation: '在第三、四元素中间加 be：The cat was Fatty. 意思和原句差不多，所以 Fatty 是宾语补语，句型是 S + V + O + C。',
  },
]

type Phase = 'strip' | 'pattern' | 'done'

export default function PatternBench() {
  const [itemIndex, setItemIndex] = useState(0)
  const [struck, setStruck] = useState<readonly number[]>([])
  const [phase, setPhase] = useState<Phase>('strip')
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'ok'; text: string }>()
  const [wrongTokens, setWrongTokens] = useState<readonly number[]>([])
  const [finished, setFinished] = useState(false)
  const item = benchItems[itemIndex]

  function toggleToken(index: number) {
    if (phase !== 'strip') return
    setWrongTokens([])
    setFeedback(undefined)
    setStruck(previous => previous.includes(index) ? previous.filter(value => value !== index) : [...previous, index])
  }

  function checkStrip() {
    const wrong = struck.filter(index => !item.tokens[index].modifier)
    const missed = item.tokens.some((token, index) => token.modifier && !struck.includes(index))
    if (wrong.length) {
      setWrongTokens(wrong)
      setFeedback({ tone: 'error', text: `「${wrong.map(index => item.tokens[index].text).join('」「')}」是主要元素，点掉它们句子就不成立了。再试一次。` })
      return
    }
    if (missed) {
      setFeedback({ tone: 'error', text: '还有可有可无的修饰语没点掉。提示：修饰动词的方式、时间、地点成分，删掉后句子依然成立。' })
      return
    }
    const core = item.tokens.length - struck.length
    setPhase('pattern')
    setFeedback({ tone: 'ok', text: `修饰语清理完毕，剩下 ${core} 个主要元素。这是哪种句型？` })
  }

  function pickPattern(pattern: PatternId) {
    if (phase !== 'pattern') return
    if (pattern === item.pattern) {
      setPhase('done')
      setFeedback(undefined)
      return
    }
    const hint = item.probe
      ? `用 be 检验：${item.probe.sentence} 意思和原句${item.probe.holds ? '差不多' : '完全不同'}，再想想第三个元素是宾语还是补语。`
      : '先数一数剩下的主要元素个数。'
    setFeedback({ tone: 'error', text: `不是 ${patternLabels[pattern]}。${hint}` })
  }

  function nextItem() {
    if (itemIndex + 1 >= benchItems.length) {
      setFinished(true)
      return
    }
    setItemIndex(value => value + 1)
    setStruck([])
    setWrongTokens([])
    setPhase('strip')
    setFeedback(undefined)
  }

  if (finished) return <section className="lesson-panel sentence-bench" aria-label="句型工作台">
    <p><strong>五句全部核对完成。</strong>两个元素的只有 S + V；三个元素用「换 be」分辨宾语和补语；四个元素用「加 be」分辨双宾语和宾语补语。</p>
  </section>

  return <section className="lesson-panel sentence-bench" aria-label="句型工作台">
    <p className="bench-progress">第 {itemIndex + 1} / {benchItems.length} 句 · {phase === 'strip' ? '点掉可有可无的修饰语' : phase === 'pattern' ? '判断句型' : '核对解析'}</p>
    <div className="bench-tokens">
      {item.tokens.map((token, index) => <button type="button" key={token.text} className="bench-token"
        aria-pressed={struck.includes(index)} disabled={phase !== 'strip'}
        data-verdict={wrongTokens.includes(index) ? 'wrong' : undefined}
        onClick={() => toggleToken(index)}>{token.text}</button>)}
    </div>
    {feedback && <p className="bench-feedback" data-tone={feedback.tone} role="status">{feedback.text}</p>}
    {phase === 'strip' && <div className="lesson-controls">
      <button type="button" onClick={checkStrip}>核对修饰语</button>
    </div>}
    {phase === 'pattern' && <div className="lesson-choices">
      {(Object.keys(patternLabels) as PatternId[]).map(pattern => <button type="button" key={pattern}
        onClick={() => pickPattern(pattern)}>{patternLabels[pattern]}</button>)}
    </div>}
    {phase === 'done' && <ContentReveal animation="disclosure">
      <p className="bench-feedback" data-tone="ok" role="status">正确：{patternLabels[item.pattern]}。</p>
      <p>{item.explanation}</p>
      <div className="lesson-controls"><button type="button" onClick={nextItem}>{itemIndex + 1 >= benchItems.length ? '完成工作台' : '下一句'}</button></div>
    </ContentReveal>}
  </section>
}