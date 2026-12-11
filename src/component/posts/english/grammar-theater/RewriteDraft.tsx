import { useEffect, useState } from 'react'
import GrammarHint from './GrammarHint'
import type { GrammarHelpRequest } from '../../../../../shared/ai/contracts'

interface Draft {
  rewrite: string
  reasoning: string
}

const emptyDraft: Draft = { rewrite: '', reasoning: '' }

type RewriteExercise = Exclude<GrammarHelpRequest['exercise'], 'tense-reference'>

const capstoneStorageKeys: Partial<Record<RewriteExercise, string>> = {
  'rewrite-handoff': 'jay-grammar-capstone-draft-handoff-v1',
  'rewrite-release': 'jay-grammar-capstone-draft-release-v1',
}

export default function RewriteDraft({ exercise }: { exercise: RewriteExercise }) {
  const capstoneKey = capstoneStorageKeys[exercise]
  const storageKey = capstoneKey ?? `jay-grammar-${exercise}-draft-v1`
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [saveStatus, setSaveStatus] = useState('')

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (!raw) return
      const value: unknown = JSON.parse(raw)
      if (value && typeof value === 'object' && 'rewrite' in value && 'reasoning' in value &&
        typeof value.rewrite === 'string' && typeof value.reasoning === 'string') {
        setDraft({ rewrite: value.rewrite, reasoning: value.reasoning })
        setSaveStatus(capstoneKey ? '已恢复此路线的草稿。' : '已恢复草稿。')
      }
    } catch { /* A fresh draft is still available. */ }
  }, [capstoneKey, storageKey])

  function update(field: keyof Draft, value: string) {
    const next = { ...draft, [field]: value }
    setDraft(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setSaveStatus('草稿已保存到此浏览器。')
    } catch {
      setSaveStatus('浏览器存储不可用。草稿仍保留在当前页面。')
    }
  }

  return <div className="lesson-panel lesson-rewrite-draft">
    <section aria-label={capstoneKey ? '结业改写草稿' : '改写草稿'}>
      <label>
        {capstoneKey ? '新版英文说明' : '我的英文改写'}
        <textarea rows={5} lang="en" value={draft.rewrite} onChange={event => update('rewrite', event.target.value)} />
      </label>
      <label>
        我的改写理由
        <textarea rows={3} value={draft.reasoning} onChange={event => update('reasoning', event.target.value)} />
      </label>
      <div className="bench-progress" role="status">{saveStatus}</div>
    </section>
    <GrammarHint exercise={exercise} answer={draft.rewrite} reasoning={draft.reasoning} />
  </div>
}
