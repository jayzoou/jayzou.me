import { getPageMetadata, latestArticles, siteMetadata } from '../src/content/catalog.ts'
import { feedPath } from '../src/lib/pageRoutes.ts'

function xml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

export const feedLink = `<link rel="alternate" type="application/rss+xml" title="${xml(siteMetadata.name)}" href="${feedPath}">`

export function articleFeed() {
  // Canonical URLs keep item identity stable across edits. Build time is not a publication date.
  const items = latestArticles.map(({ article, category }) => {
    const link = xml(getPageMetadata(article.path).canonical)
    return `    <item>
      <title>${xml(article.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <dc:creator>${xml(siteMetadata.name)}</dc:creator>
      <category>${xml(category.label)}</category>
      <description>${xml(article.description)}</description>
    </item>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${xml(siteMetadata.name)}</title>
    <link>${xml(siteMetadata.url)}/</link>
    <atom:link href="${xml(new URL(feedPath, siteMetadata.url).href)}" rel="self" type="application/rss+xml"/>
    <description>${xml(siteMetadata.description)}</description>
    <language>zh-CN</language>
${items.join('\n')}
  </channel>
</rss>
`
}
