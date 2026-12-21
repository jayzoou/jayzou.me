// Also runs in the standalone Mac publisher. No article text is opened or sent.
import { watch, type FSWatcher } from 'node:fs'
import { lstat } from 'node:fs/promises'
import { join, sep } from 'node:path'

export function watchBlogWriting(posts: string, articlePaths: string[]) {
  const articles = new Set(articlePaths.map(path => path.replace(/\/$/, '')))
  const started = Date.now()
  let until = 0
  let watcher: FSWatcher | undefined

  function close() {
    watcher?.close()
    watcher = undefined
    until = 0
  }

  try {
    watcher = watch(posts, { recursive: true, persistent: false }, async (_, filename) => {
      if (!filename?.endsWith('.mdx')) return
      const parts = filename.split(sep)
      if (parts.some(part => !part || /^[.#~]/.test(part))) return
      // Index.mdx can be a category listing or a standalone lesson.
      if (parts.at(-1) === 'Index.mdx' && !articles.has('/posts/' + parts.slice(0, -1).join('/'))) return
      // Atomic editor saves often arrive as renames. Ignore deletions and old files moved here.
      const file = await lstat(join(posts, filename)).catch(() => undefined)
      // macOS can deliver a batch containing changes made just before watch() started.
      if (!watcher || !file?.isFile() || !file.size || file.mtimeMs < started || Math.abs(Date.now() - file.mtimeMs) > 10_000) return
      until = Math.max(until, file.mtimeMs + 5 * 60_000)
    })
    watcher.on('error', close)
    return { read: (now = Date.now()) => now < until, close }
  } catch {
    close()
    return undefined
  }
}
