import { spawnSync } from 'node:child_process'
import type { Plugin } from 'vite'
import { getArticleEntry } from '../src/content/catalog.ts'
import { pagePathToRoute } from '../src/lib/pageRoutes.ts'

export function articleChanges(log: string) {
  const changes = new Map<string, { path: string; at: number; added: boolean }>()
  let at = 0
  for (const line of log.split('\n')) {
    if (/^\d+$/.test(line)) {
      at = Number(line) * 1000
      continue
    }
    const [status, file] = line.split('\t')
    if (!at || !file?.endsWith('.mdx') || (status !== 'A' && status !== 'M')) continue
    const entry = getArticleEntry(pagePathToRoute(file))
    if (entry?.category.section === 'work') continue
    const article = entry?.article
    if (article?.status !== 'published' || changes.has(article.path)) continue
    changes.set(article.path, { path: article.path, at, added: status === 'A' })
  }
  return [...changes.values()].sort((a, b) => b.at - a.at || Number(b.added) - Number(a.added))
}

export function recentArticles(): Plugin {
  const id = 'virtual:recent-articles'
  return {
    name: 'recent-articles',
    resolveId(source) { if (source === id) return '\0' + id },
    load(source) {
      if (source !== '\0' + id) return
      // A shallow checkout's root diff would misleadingly date every file to the same commit.
      const log = spawnSync('git', ['log', '--min-parents=1', '--format=%ct', '--name-status',
        '--diff-filter=AM', '--no-renames', '-n', '100', '--', 'pages/posts/*.mdx'], { encoding: 'utf8' })
      return 'export default ' + JSON.stringify(log.status === 0 ? articleChanges(log.stdout) : [])
    },
  }
}
