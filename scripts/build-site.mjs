import { writeFile } from 'node:fs/promises'
import pages from 'sidepages/react'
import { build, normalizePath } from 'vite'
import { getArticleEntry, getPageMetadata } from '../src/content/catalog.ts'

const sources = {}
const site = pages({
  mode: 'static',
  dir: 'pages',
  // SidePages discovers the files. Vite keeps our Shiki, math and article trace plugins.
  mdx: 'external',
  indexNames: ['Index'],
  hydrate: true,
  document: {
    lang: 'zh-CN',
    icon: '/favicon.svg',
    viewport: 'width=device-width, initial-scale=1.0, viewport-fit=cover',
  },
  wrap: 'src/site.ts',
  resolvePage({ path }) {
    const { noindex, ...head } = getPageMetadata(path)
    const published = getArticleEntry(path)?.article.status === 'published'
    return {
      ...(published && { wrap: 'src/reader.ts' }),
      head: noindex ? { ...head, robots: 'noindex' } : head,
    }
  },
  onPagesResolved(rows) {
    for (const { path, source, entry, chunks } of rows) {
      if (!source.endsWith('.mdx') || !entry || chunks.length !== 1) {
        throw new Error(`Expected one hydrated MDX module for ${path} (${source})`)
      }
      sources[source] = { file: chunks[0], path }
    }
  },
})

const { output } = await build({ plugins: [site] })
// The site also preloads the shared router and, on articles, the reading layout.
for (const chunk of output) {
  if (chunk.type !== 'chunk') continue
  for (const file of ['src/component/ArticleLayout.tsx', 'src/main.tsx']) {
    if (chunk.moduleIds.some(id => normalizePath(id).endsWith('/' + file))) {
      sources[file] = { file: chunk.fileName }
    }
  }
}
await writeFile('dist/.vite/pages.json', JSON.stringify(sources, null, 2))
