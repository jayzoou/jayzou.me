import type { ReactNode } from 'react'
import { blindPathFor, learningLinks, projectPathFor, type LearningKey, type LearningLink } from '../../shared/ai/learningLinks'
import { useLearnOrigin } from '../lib/useLearnOrigin'
import { learningScope } from '../../shared/ai/learningScopes'

export default function LearningLinks({ route, children, extra, prefix }: {
  route: LearningKey
  children: ReactNode
  extra?: Partial<Record<LearningKey, string>>
  prefix?: string
}) {
  const origin = useLearnOrigin()
  if (!origin) return null
  function row(key: LearningKey, label: ReactNode) {
    const target: LearningLink = learningLinks[key]
    const scope = target.question ? learningScope(target.question) : undefined
    return <p key={key} data-knowledge-exclude="" data-learning={key}>
      {key === route && prefix}<a rel="noreferrer" href={origin + target.lesson}>{label}</a>
      {target.task && <> · <a rel="noreferrer" href={origin + projectPathFor(target.task)}>
        {scope ? scope.role + ' · ' + scope.task : '动手实作'}
      </a></>}
      {target.question && <> · <a rel="noreferrer" href={origin + blindPathFor(target.question)}>
        闭卷练习{scope && ' · ' + scope.quiz}
      </a></>}
    </p>
  }
  return <>{row(route, children)}
    {extra && (Object.keys(extra) as LearningKey[]).map(key => row(key, extra[key]))}
  </>
}
