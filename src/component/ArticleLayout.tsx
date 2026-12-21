import { lazy, Suspense, useState, type ReactNode } from 'react'
import { seriesMode } from './posts/event-loop/lessonMode'
import { useLocation, useOutletContext } from 'react-router-dom'
import { MDXProvider } from '@mdx-js/react'
import type { Article, Category } from '../content/catalog'
import { useStudyEntry } from '../lib/ai/studyEntry'
import ArticleHeadings from './ArticleHeadings'
import ArticlePagination from './ArticlePagination'
import { SeriesNav } from './ArticleSeries'
import ArticleReturnLink from './ArticleReturnLink'
import ArticleTable from './ArticleTable'
import CodeBlock from './CodeBlock'
import { Heading2, Heading3 } from './HeadingAnchor'
import TableOfContents from './TableOfContents'
import ArticleAssistant from './ai/ArticleAssistant'
import RelatedTools from './uses/RelatedTools'
import './ArticleLayout.css'

const StudyProgress = lazy(() => import('./ai/StudyProgress'))
const mdxComponents = { pre: CodeBlock, table: ArticleTable, ArticleTable, 'article-tools': ArticleAssistant, h2: Heading2, h3: Heading3 }

export default function ArticleLayout({ article, category, children }: {
  article: Article; category: Category; children: ReactNode
}) {
  const { state } = useLocation()
  const entering = useOutletContext<boolean>()
  const showStudy = useStudyEntry(article.path, state)
  const mode = useState(true)
  return <seriesMode.Provider value={article.series ? mode : null}>
    <ArticleHeadings path={article.path}>
      <div className="content-with-toc">
        <TableOfContents />
        <main id="page-content" tabIndex={-1} className="page-content prose" data-entering={entering || undefined}>
          <div className="article-category" data-knowledge-exclude>
            <ArticleReturnLink categoryPath={category.path}>← {category.label}</ArticleReturnLink>
            <SeriesNav article={article} category={category} />
          </div>
          {showStudy && <Suspense fallback={null}><StudyProgress path={article.path} /></Suspense>}
          <MDXProvider components={mdxComponents}>{children}</MDXProvider>
          {showStudy && <Suspense fallback={null}><StudyProgress path={article.path} footer /></Suspense>}
          <RelatedTools kind="article" id={article.path} />
          {category.path !== article.path && <ArticlePagination article={article} category={category} />}
        </main>
      </div>
    </ArticleHeadings>
  </seriesMode.Provider>
}
