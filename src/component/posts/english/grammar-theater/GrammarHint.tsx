import { useContext, useEffect, useRef, useState } from 'react'
import {
  grammarHelpPath, grammarHelpRequestSchema, grammarHelpResponseSchema, grammarReasoningLimit, grammarRewriteLimit,
  tenseExplanationLimit, type GrammarHelpRequest, type GrammarHelpResponse,
} from '../../../../../shared/ai/contracts'
import { grammarCriteria, grammarExercises } from '../../../../../shared/ai/grammarTheaterHelp'
import ContentReveal from '../../../ContentReveal'
import { apiUrl } from '../../../../lib/ai/client'
import { theaterMode } from './theaterMode'

type Exercise = GrammarHelpRequest['exercise']

export default function GrammarHint({ exercise, answer, reasoning }: {
  exercise: Exercise
  answer: string
  reasoning?: string
}) {
  const mode = useContext(theaterMode)
  if (mode === 'read') return null
  const parsed = grammarHelpRequestSchema.safeParse(exercise === 'tense-reference'
    ? { exercise, answer } : { exercise, answer, reasoning: reasoning?.trim() || undefined })
  const attempt = parsed.success ? parsed.data : undefined
  const answerLimit = exercise === 'tense-reference' ? tenseExplanationLimit : grammarRewriteLimit
  const tooLong = answer.trim().length > answerLimit || (reasoning?.trim().length ?? 0) > grammarReasoningLimit
  return <HintRequest key={JSON.stringify(attempt ?? null)} exercise={exercise} attempt={attempt} tooLong={tooLong} />
}

function HintRequest({ exercise, attempt, tooLong }: {
  exercise: Exercise
  attempt: GrammarHelpRequest | undefined
  tooLong: boolean
}) {
  const inFlight = useRef<AbortController>(undefined)
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState<GrammarHelpResponse>()
  const task = grammarExercises[exercise]
  const isRewrite = exercise !== 'tense-reference'

  useEffect(() => () => { inFlight.current?.abort() }, [])

  function stop() {
    inFlight.current?.abort()
    inFlight.current = undefined
    setBusy(false)
  }

  async function requestHint() {
    if (!attempt || inFlight.current) return
    const controller = new AbortController()
    inFlight.current = controller
    setBusy(true)
    setReply(undefined)
    try {
      const response = await fetch(apiUrl(grammarHelpPath), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attempt),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('Grammar hint request failed')
      const hint = grammarHelpResponseSchema.parse(await response.json())
      if (!task.criteria.includes(hint.criterion)) throw new Error('Unexpected grammar criterion')
      if (!controller.signal.aborted) setReply(hint)
    } catch {
      if (!controller.signal.aborted) setReply({ source: 'author', ...task.hint })
    } finally {
      if (inFlight.current === controller && !controller.signal.aborted) {
        inFlight.current = undefined
        setBusy(false)
      }
    }
  }

  return <section className="lesson-help-form lesson-grammar-hint" aria-label="练习点拨">
    <p className="bench-progress">
      {isRewrite ? '点击点拨后，仅发送这道题的英文改写和理由。' : '点击点拨后，仅发送你写下的时态解释。'}
    </p>
    {tooLong && isRewrite && <p className="bench-feedback">点拨支持最多 {grammarRewriteLimit} 字符的改写和 {grammarReasoningLimit} 字符的理由。可以缩短后再试。</p>}
    <div className="lesson-controls">
      <button type="button" disabled={!attempt || busy} onClick={() => { void requestHint() }}>AI 点拨</button>
      {busy && <button type="button" onClick={stop}>停止点拨</button>}
    </div>
    <div role="status">
      {busy && '正在准备点拨…'}
      {reply && <ContentReveal animation="inline">
        <p><strong>{reply.source === 'ai' ? 'AI 提示' : '作者提示'} · {grammarCriteria[reply.criterion]}</strong></p>
        <p>{reply.text}</p>
      </ContentReveal>}
    </div>
  </section>
}
