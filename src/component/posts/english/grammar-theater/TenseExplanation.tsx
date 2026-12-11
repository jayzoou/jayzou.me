import { useState } from 'react'
import { tenseExplanationLimit } from '../../../../../shared/ai/contracts'
import GrammarHint from './GrammarHint'

export default function TenseExplanation() {
  const [answer, setAnswer] = useState('')
  return <div className="lesson-panel lesson-help-form">
    <label>
      我的时态解释
      <textarea rows={3} maxLength={tenseExplanationLimit} value={answer} onChange={event => setAnswer(event.target.value)} />
    </label>
    <GrammarHint exercise="tense-reference" answer={answer} />
  </div>
}
