import { useCallback, useEffect, useRef, useState, type ContextType } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigate, useNavigation } from 'react-router-dom'
import { getArticleEntry, getPageMetadata } from '../content/catalog'
import { sharePrefix, ExploreActive, ExploreEntry, type ExploreRequest } from '../lib/explore/entry'
import ExploreBoundary from './explore/ExploreBoundary'
import NavBar from './NavBar'
import { askPath, normalizeRoute } from '../lib/pageRoutes'
import { ReadingIndex, useReadingIndex } from '../lib/ai/readingIndex'
import { SetGuideActivity, type GuideActivity } from '../lib/ai/guideActivity'

export function NavigationStatus({ loadingPath }: { loadingPath?: string }) {
  const [slowPath, setSlowPath] = useState<string>()
  useEffect(() => {
    if (!loadingPath) return
    const timer = window.setTimeout(() => setSlowPath(loadingPath), 800)
    return () => { clearTimeout(timer); setSlowPath(undefined) }
  }, [loadingPath])

  return <div className="navigation-status" role="status">
    {loadingPath && slowPath === loadingPath && <span className="sr-only">正在打开页面…</span>}
  </div>
}

const Layout = () => {
  const { pathname, hash, key, search, state } = useLocation()
  const navigate = useNavigate()
  const assistant = normalizeRoute(pathname) === normalizeRoute(askPath)
  const [request, setRequest] = useState<ExploreRequest>()
  const [activity, setActivity] = useState<GuideActivity>('idle')
  const inside = normalizeRoute(pathname) === '/inside'
  const local = useRef<{ origin: string; panel: ExploreRequest } | undefined>(undefined)
  const open = useCallback<ContextType<typeof ExploreEntry>>((trigger, intent, destination) => {
    if (intent === 'replay') {
      // The link owns navigation. Keep focus restoration local to this history entry.
      local.current = { origin: key, panel: { trigger, intent: 'trace', sequence: 0 } }
      return
    }
    if (inside && !request) {
      // A local panel owns one Back step. Keep its DOM trigger out of history.state.
      local.current = { origin: key, panel: { trigger, destination, intent } }
      void navigate({ pathname, search, hash }, { state: { ...state, insidePanel: key }, preventScrollReset: true })
      return
    }
    setRequest(previous => destination
      ? { trigger, destination, sequence: (previous?.sequence ?? 0) + 1 }
      : { trigger, intent, link: previous?.link, sequence: previous?.sequence })
  }, [inside, request, key, navigate, pathname, search, hash, state])
  useEffect(() => {
    const visit = local.current
    if ((inside || assistant) && visit) {
      if (state?.insidePanel === visit.origin) {
        setRequest(visit.panel)
        return
      }
      if (key === visit.origin) {
        setRequest(undefined)
        visit.panel.trigger?.focus({ preventScroll: true })
        return
      }
    }
    if (visit && !visit.panel.trigger?.isConnected) local.current = undefined
    const insideHint = typeof state?.insideHint === 'string' ? state.insideHint : undefined
    const reply = hash === sharePrefix + 'reply' || hash === sharePrefix + 'reply-demo'
    if (pathname === '/' && reply) {
      // Preserve existing links to the reply inspector after moving the composer.
      void navigate({ pathname: askPath, hash, search }, { replace: true, state })
    } else if (assistant && reply) {
      setRequest({ intent: 'trace', sequence: 0, insideHint })
    } else if (hash === sharePrefix + 'highlight' && getArticleEntry(pathname)?.article.status === 'published') {
      setRequest({ intent: 'article', sequence: 0, highlight: normalizeRoute(pathname), insideHint })
    } else if (hash === sharePrefix + 'article' && getArticleEntry(pathname)?.article.status === 'published') {
      setRequest({ intent: 'article', sequence: 0 })
    } else if (hash.startsWith(sharePrefix)) setRequest({ link: { hash, path: pathname, key } })
    else if (!assistant) setRequest(previous => previous?.highlight || previous?.insideHint || (previous?.intent === 'trace' && !previous.trigger) ? undefined : previous)
  }, [inside, hash, pathname, key, assistant, navigate, search, state])
  const exit = useCallback(() => {
    if (((inside || assistant) && local.current && state?.insidePanel === local.current.origin) || (request?.insideHint && state?.insideHint && hash.startsWith(sharePrefix))) {
      void navigate(-1)
      return
    }
    const trigger = request?.trigger
    setRequest(undefined)
    if (hash.startsWith(sharePrefix)) void navigate({ pathname, search, hash: '' }, { replace: true, state, preventScrollReset: true })
    if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  }, [inside, assistant, request, hash, pathname, search, navigate, state])
  const navigation = useNavigation()
  const destination = navigation.location?.pathname
  const loadingPath = destination && normalizeRoute(destination) !== normalizeRoute(pathname) ? destination : undefined
  const entry = getArticleEntry(pathname)
  const published = entry?.article.status === 'published' ? entry : undefined
  const readingIndex = useReadingIndex(!!published)
  const isPostPage = pathname.startsWith('/posts')
  const pageClass = !isPostPage ? '' : entry ? 'prose' : 'catalog-content'
  const [transition, setTransition] = useState({ path: pathname, previous: '', key: 0, animate: false })
  // scrollIntoView includes the entry translation. Keep an anchored article still
  // from the first layout, even if its hash later changes on the same page.
  if (transition.path !== pathname) setTransition({
    path: pathname, previous: transition.path, key: transition.key + 1, animate: !(published && hash),
  })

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

  const entering = transition.animate
  const content = published
    ? <ReadingIndex.Provider value={readingIndex}><Outlet key={published.article.path} context={entering} /></ReadingIndex.Provider>
    : <div className="content-container">
        <main key={transition.key} id="page-content" tabIndex={-1} className={`page-content ${pageClass}`} data-entering={entering || undefined}>
          <Outlet context={transition.previous} />
        </main>
      </div>

  return <ExploreEntry.Provider value={open}>
    <ExploreActive.Provider value={!!request}>
      <div className={`site-layout${assistant ? ' site-layout-ask' : ''}`}>
        <NavBar activity={assistant && !request ? activity : 'idle'} />
        <NavigationStatus loadingPath={loadingPath} />
        <SetGuideActivity.Provider value={setActivity}>
          {content}
        </SetGuideActivity.Provider>
        <ScrollRestoration storageKey="jay-scroll-positions" />
      </div>
    </ExploreActive.Provider>
    {request && <ExploreBoundary key={request.sequence ?? (request.link && request.link.key + request.link.hash)} request={request} onClose={exit} />}
  </ExploreEntry.Provider>
}

export default Layout
