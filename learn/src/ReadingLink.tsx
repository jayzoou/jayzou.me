import { publicEdition } from './edition'
import { useEffect, useState, type ReactNode } from 'react'
import { type LearningKey, type LearningLink, learningLinks } from '../../shared/ai/learningLinks'
import { blog } from './course'

export function ReadingLink({ route, children, className }: {
  route: LearningKey
  children: ReactNode
  className?: string
}) {
  const [origin, set] = useState(blog)
  useEffect(() => {
    if (!publicEdition && ['localhost', '127.0.0.1'].includes(location.hostname)) set('http://127.0.0.1:5173')
  }, [])
  return <a className={className} href={origin + learningLinks[route].article} rel="noreferrer">{children}</a>
}

const keys = Object.keys(learningLinks) as LearningKey[]

export function LessonReading({ path, question }: { path: string; question?: string }) {
  const route = keys.find(key => learningLinks[key].lesson.split('#')[0] === path)
  if (!route) return null
  const target: LearningLink = learningLinks[route]
  return <ReadingLink route={route}>
    {question && question !== target.question ? '延伸阅读 · 同课博客' : '回到博客原文'}
  </ReadingLink>
}

// Shared tasks can serve several lessons. Keep the editor's original default exercise.
export function TaskReading({ task }: { task: string }) {
  const seen = new Set<string>()
  return keys.map(key => {
    const item: LearningLink = learningLinks[key]
    if (item.task !== task) return null
    if (seen.has(item.article)) return null
    seen.add(item.article)
    const label = key === 'loop' ? '手写 Agent · 回执配对'
      : key === 'report' ? '手写 Agent · 报告引用'
      : key === 'review' ? '调研台 · 复核原文'
      : key === 'terminal' ? '流式对话 · 中断恢复'
      : key === 'latency' ? '首段时间 · 计时条件'
      : key === 'generation' ? '订单系统 · 请求代次'
      : key === 'hosts' ? '调研台 · 宿主职责' : '回到博客原文'
    return <ReadingLink key={key} route={key} className="inline-link">{label}</ReadingLink>
  })
}
