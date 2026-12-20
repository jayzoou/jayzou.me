import { useContext, useEffect, useState } from 'react'
import changes from 'virtual:recent-articles'
import { githubOwner, type DeskPresence, type ProjectActivity } from '../../shared/activity'
import { categories, getArticle } from '../content/catalog'
import { useLocation } from 'react-router-dom'
import { ExploreActive, sharePrefix } from './explore/entry'
import { watchActivity } from './activityStream'

const articles = changes.flatMap(({ path, at, added }) => {
  const article = getArticle(path)
  return article?.status === 'published'
    ? [{ kind: 'article' as const, label: added ? '新文章' : '文章更新', text: article.title, href: path + '/', at }]
    : []
})
// Source archives and single-commit checkouts have no trustworthy update dates.
if (!articles.length) {
  for (const { articles: entries } of categories) {
    for (const article of entries) {
      if (article.status === 'published' && article.featured) {
        articles.push({ kind: 'article', label: '精选', text: article.title, href: article.path + '/', at: 0 })
      }
    }
  }
}

function projectRow({ kind, repo, at, pushes }: ProjectActivity) {
  const text = {
    created: '新建了公开仓库 ' + repo,
    push: '向 ' + repo + ' 推送了' + (pushes && pushes > 1 ? ' ' + pushes + ' 次' : '') + '代码',
    release: '发布了 ' + repo + ' 的新版本',
    updated: repo + ' 仓库有更新',
  }[kind]
  const href = 'https://github.com/' + githubOwner + '/' + repo + (kind === 'release' ? '/releases' : '')
  return { kind, label: 'GitHub', text, href, at }
}

export function useActivity() {
  const { hash } = useLocation()
  const exploring = useContext(ExploreActive)
  const enabled = !exploring && !hash.startsWith(sharePrefix)
  const [projects, setProjects] = useState<ProjectActivity[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [presence, setPresence] = useState<DeskPresence>({ working: false })
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const stop = watchActivity((items, failed) => {
      setNow(Date.now())
      setProjects(items)
      setStatus(failed ? 'unavailable' : 'ready')
    }, setPresence)
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, 30_000)
    return () => {
      window.clearInterval(timer)
      stop()
    }
  }, [enabled])

  const rows = projects.filter(item => item.at <= now).map(projectRow)
  const timeline = [...articles, ...rows].sort((a, b) => b.at - a.at)
  // Keep both sources represented in the compact homepage view.
  const items = rows.length && articles.length
    ? [...articles.slice(0, 4), ...rows.slice(0, 4)].sort((a, b) => b.at - a.at).slice(0, 5)
    : timeline.slice(0, 5)
  return { items, timeline, status, now, working: enabled && presence.working, track: enabled ? presence.track : undefined }
}
