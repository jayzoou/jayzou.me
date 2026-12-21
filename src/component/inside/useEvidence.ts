import { questions } from './evidence'
import { edited, sampleQuestion, type Manuscript } from './manuscriptData'
import { rankExamples } from './rankExamples'
import { useTrial } from './useTrial'

// Store only the choice. The packets, result cards and comparisons all read the
// same winning passage, including when a new draft replaces the sample article.
export function useEvidence(draft: Manuscript) {
  const [saved, remember] = useTrial('evidenceChoice', undefined)
  const { revision } = draft
  const first = edited(draft) ? -1 : 0
  const { index, model } = saved?.revision === revision ? saved : { index: first < 0 ? -1 : 1, model: true }
  const mine = index < 0
  const sample = sampleQuestion(draft)
  const query = mine ? sample.text : questions[index].text
  const short = mine ? sample.short : index === 1 ? '如何计数' : questions[index].label
  const ranking = mine ? [] : rankExamples(query)
  const item = mine ? { ...sample, quote: draft.body, heading: draft.title, label: sample.short, preview: ['文中', '写', '道…'] } : ranking[0].chapter
  const source = mine ? '你的原稿' : '原文 §' + ranking[0].chapter.section
  const excerpt = '原文摘录“' + item.quote + '”'
  const next = () => remember({ revision, model, index: index === questions.length - 1 ? first : index + 1 })
  const setModel = (enabled: boolean) => remember({ revision, index, model: enabled })
  return { index, model, mine, query, short, ranking, item, source, excerpt, next, setModel }
}

export type Evidence = ReturnType<typeof useEvidence>
