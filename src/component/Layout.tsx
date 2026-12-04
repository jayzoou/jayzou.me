import { useEffect } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { MDXProvider } from '@mdx-js/react'
import { getArticleEntry, getPageMetadata } from '../content/catalog'
import NavBar from './NavBar'
import TableOfContents from './TableOfContents'
import ArticleHeadings from './ArticleHeadings'
import ArticlePagination from './ArticlePagination'
import ArticleTable from './ArticleTable'
import CodeBlock from './CodeBlock'
import ArticleAssistant from './ai/ArticleAssistant'

const mdxComponents = { pre: CodeBlock, table: ArticleTable, 'article-tools': ArticleAssistant }

const Layout = () => {
  const { pathname } = useLocation()
  const entry = getArticleEntry(pathname)
  const published = entry?.article.status === 'published' ? entry : undefined
  const category = published?.category
  const isPostPage = pathname.startsWith('/posts')
  const pageClass = !isPostPage ? '' : entry ? 'prose' : 'catalog-content'

  useEffect(() => {
    document.getElementById('root')?.setAttribute('data-hydrated', 'true')
    const metadata = getPageMetadata(pathname)
    document.title = metadata.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', metadata.description)
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', metadata.canonical)
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (metadata.noindex) {
      const element = robots || document.createElement('meta')
      element.name = 'robots'
      element.content = 'noindex'
      if (!robots) document.head.appendChild(element)
    } else robots?.remove()
  }, [pathname])

  const content = <div className={category ? 'content-with-toc' : 'content-container'}>
    {category && <TableOfContents />}
    <main className={`page-content ${pageClass}`}>
      {category && <div className="article-category"><Link to={category.path}>← {category.label}</Link></div>}
      <MDXProvider components={mdxComponents}><Outlet /></MDXProvider>
      {published && <ArticlePagination {...published} />}
    </main>
  </div>

  return <div className={`site-layout${pathname === '/' ? ' site-layout-home' : ''}`}>
    <NavBar />
    {published ? <ArticleHeadings key={published.article.path}>{content}</ArticleHeadings> : content}
    <ScrollRestoration storageKey="jay-scroll-positions" />
  </div>
}

export default Layout
