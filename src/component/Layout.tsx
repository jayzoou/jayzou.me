import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigate, useNavigation } from 'react-router-dom'
import { MDXProvider } from '@mdx-js/react'
import { getArticleEntry, getPageMetadata } from '../content/catalog'
import { sharePrefix, ExploreActive, ExploreEntry, type Destination, type ExploreRequest } from '../lib/explore/entry'
import ExploreBoundary from './explore/ExploreBoundary'
import NavBar from './NavBar'
import TableOfContents from './TableOfContents'
import ArticleHeadings from './ArticleHeadings'
import ArticlePagination from './ArticlePagination'
import ArticleTable from './ArticleTable'
import CodeBlock from './CodeBlock'
import { Heading2, Heading3 } from './HeadingAnchor'
import ArticleAssistant from './ai/ArticleAssistant'
import ArticleReturnLink from './ArticleReturnLink'
import { normalizeRoute } from '../lib/pageRoutes'
import { useStudyEntry } from '../lib/ai/studyEntry'
import { ReadingIndex, useReadingIndex } from '../lib/ai/readingIndex'
import { SetGuideActivity, type GuideActivity } from '../lib/ai/guideActivity'

const StudyProgress = lazy(() => import('./ai/StudyProgress'))
const mdxComponents = { pre: CodeBlock, table: ArticleTable, ArticleTable, 'article-tools': ArticleAssistant, h2: Heading2, h3: Heading3 }

const Layout = () => {
  const { pathname, hash, key, search, state } = useLocation()
  const navigate = useNavigate()
  const [request, setRequest] = useState<ExploreRequest>()
  const [activity, setActivity] = useState<GuideActivity>('idle')
  const open = useCallback((trigger: HTMLElement, intent?: ExploreRequest['intent'], destination?: Destination) => {
    setRequest(previous => destination
      ? { trigger, destination, sequence: (previous?.sequence ?? 0) + 1 }
      : { trigger, intent, link: previous?.link, sequence: previous?.sequence })
  }, [])
  useEffect(() => {
    if (pathname === '/' && (hash === sharePrefix + 'reply' || hash === sharePrefix + 'reply-demo')) {
      setRequest({ intent: 'trace', sequence: 0 })
    } else if (hash === sharePrefix + 'article' && getArticleEntry(pathname)?.article.status === 'published') {
      setRequest({ intent: 'article', sequence: 0 })
    } else if (hash.startsWith(sharePrefix)) setRequest({ link: { hash, path: pathname, key } })
    else if (pathname !== '/') setRequest(previous => previous?.intent === 'trace' && !previous.trigger ? undefined : previous)
  }, [hash, pathname, key])
  const exit = useCallback(() => {
    const trigger = request?.trigger
    setRequest(undefined)
    if (hash.startsWith(sharePrefix)) void navigate({ pathname, search, hash: '' }, { replace: true, state, preventScrollReset: true })
    if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  }, [request, hash, pathname, search, navigate, state])
  const navigation = useNavigation()
  const destination = navigation.location?.pathname
  const loadingPath = destination && normalizeRoute(destination) !== normalizeRoute(pathname) ? destination : undefined
  const [slowPath, setSlowPath] = useState<string>()
  const entry = getArticleEntry(pathname)
  const published = entry?.article.status === 'published' ? entry : undefined
  const readingIndex = useReadingIndex(!!published)
  const showStudy = useStudyEntry(published?.article.path, state)
  const category = published?.category
  const standalone = published && category?.path === published.article.path
  const isPostPage = pathname.startsWith('/posts')
  const pageClass = !isPostPage ? '' : entry ? 'prose' : 'catalog-content'
  const [transition, setTransition] = useState({ path: pathname, key: 0 })
  if (transition.path !== pathname) setTransition({ path: pathname, key: transition.key + 1 })

  useEffect(() => {
    if (!loadingPath) return
    const timer = window.setTimeout(() => setSlowPath(loadingPath), 200)
    return () => { clearTimeout(timer); setSlowPath(undefined) }
  }, [loadingPath])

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
    <main key={transition.key} className={`page-content ${pageClass}`} data-entering={transition.key > 0 || undefined}>
      {category && <div className="article-category"><ArticleReturnLink categoryPath={category.path}>← {category.label}</ArticleReturnLink></div>}
      {published && showStudy && <Suspense fallback={null}><StudyProgress path={published.article.path} /></Suspense>}
      <MDXProvider components={mdxComponents}><Outlet /></MDXProvider>
      {published && showStudy && <Suspense fallback={null}><StudyProgress path={published.article.path} footer /></Suspense>}
      {published && !standalone && <ArticlePagination {...published} />}
    </main>
  </div>

  return <ExploreEntry.Provider value={open}>
    <ExploreActive.Provider value={!!request}>
      <div className={`site-layout${pathname === '/' ? ' site-layout-home' : ''}`}>
        <NavBar activity={pathname === '/' && !request ? activity : 'idle'} />
        <div className="navigation-status" role="status">{loadingPath && slowPath === loadingPath && <span>正在打开页面…</span>}</div>
        <SetGuideActivity.Provider value={setActivity}>
          {published ? <ArticleHeadings key={published.article.path} path={published.article.path}>
            <ReadingIndex.Provider value={readingIndex}>{content}</ReadingIndex.Provider>
          </ArticleHeadings> : content}
        </SetGuideActivity.Provider>
        <ScrollRestoration storageKey="jay-scroll-positions" />
      </div>
    </ExploreActive.Provider>
    {request && <ExploreBoundary key={request.sequence ?? (request.link && request.link.key + request.link.hash)} request={request} onClose={exit} />}
  </ExploreEntry.Provider>
}

export default Layout
