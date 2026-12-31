import { lazy, Suspense, useContext, useLayoutEffect, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { ExploreEntry } from '../lib/explore/entry'
import { seriesMode } from './posts/event-loop/lessonMode'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import { MDXProvider } from '@mdx-js/react'
import { articleTopics, getArticle, topicIds, type Article, type Category } from '../content/catalog'
import { projectCases, projectPath } from '../content/projects'
import { projectOrigin } from '../lib/articleNavigation'
import { useHydrated } from '../lib/useHydrated'
import { useStudyEntry } from '../lib/ai/studyEntry'
import ArticleHeadings from './ArticleHeadings'
import ArticlePagination from './ArticlePagination'
import ArticleSubscription from './ArticleSubscription'
import { SeriesLink, SeriesNav } from './ArticleSeries'
import ArticleReturnLink from './ArticleReturnLink'
import ArticleTable from './ArticleTable'
import CodeBlock from './CodeBlock'
import { Heading2, Heading3 } from './HeadingAnchor'
import TableOfContents from './TableOfContents'
import ArticleAssistant from './ai/ArticleAssistant'
import RelatedTools from './uses/RelatedTools'
import './ArticleLayout.css'

const StudyProgress = lazy(() => import('./ai/StudyProgress'))
function ArticleAnchor({ href, children, ...props }: ComponentPropsWithoutRef<'a'>) {
  if (href?.startsWith('/posts/') && getArticle(href.split('#')[0])?.status === 'published' && !Object.keys(props).length) {
    return <SeriesLink to={href}>{children}</SeriesLink>
  }
  // WebKit can otherwise skip every inline link after a history restore.
  return <a href={href} tabIndex={href ? 0 : undefined} {...props}>{children}</a>
}

const mdxComponents = { a: ArticleAnchor, pre: CodeBlock, table: ArticleTable, ArticleTable, 'article-tools': ArticleAssistant, h2: Heading2, h3: Heading3 }

export default function ArticleLayout({ article, category, children }: {
  article: Article; category: Category; children: ReactNode
}) {
  const inspect = useContext(ExploreEntry)
  const { state, search } = useLocation()
  const entering = useOutletContext<boolean>()
  const showStudy = useStudyEntry(article.path, state)
  const primary = topicIds.find(topic => article.topics?.[topic] === 3)
  const example = primary && projectCases.find(project => project.id === articleTopics[primary].project)
  const source = projectOrigin(useHydrated() ? state : null)
  const build = <button type="button" id="explore=highlight" data-knowledge-exclude="" className="article-build"
    onClick={event => inspect(event.currentTarget, 'article')}>本文如何生成</button>
  const mode = useState(true)
  // A chapter without interactive blocks still carries the choice to the next one.
  const [, setInteractive] = mode
  useLayoutEffect(() => {
    setInteractive(new URLSearchParams(search).get('mode') !== 'read')
  }, [search, setInteractive])
  return <seriesMode.Provider value={mode}>
    <ArticleHeadings path={article.path}>
      <div className="content-with-toc">
        <TableOfContents />
        <main id="page-content" tabIndex={-1} className="page-content prose"
          data-post={category.section === 'work' ? undefined : ''} data-entering={entering || undefined}>
          <div className="article-category" data-knowledge-exclude>
            <ArticleReturnLink category={category} />
            <SeriesNav article={article} category={category} />
          </div>
          {showStudy && <Suspense fallback={null}><StudyProgress path={article.path} /></Suspense>}
          <MDXProvider components={mdxComponents}>{children}</MDXProvider>
          {showStudy && <Suspense fallback={null}><StudyProgress path={article.path} footer /></Suspense>}
          {example && example !== source?.project && <div className="article-example" data-knowledge-exclude="">
            <Link to={projectPath(example.id)}>
              本站实践 · {example.summary}<span aria-hidden>→</span>
            </Link>
          </div>}
          <RelatedTools kind="article" id={article.path} />
          {category.section === 'work' && build}
          <ArticlePagination article={article} category={category} />
          {category.section !== 'work' && <ArticleSubscription>
            {!source && <Link to="/projects/">看看 Jay 的项目</Link>}
            {build}
          </ArticleSubscription>}
        </main>
      </div>
    </ArticleHeadings>
  </seriesMode.Provider>
}
