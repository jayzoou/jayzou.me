import type { RouteObject } from 'react-router-dom'
import { viteReactStatic } from 'vite-react-static'
import Layout from './component/Layout'
import { NotFound, RouteError } from './component/RouteFallback'
import { getArticleEntry } from './content/catalog'
import { eagerPages, lazyPages, staticArticleLayout } from 'virtual:pages'
import { normalizeRoute, pagePathToRoute } from './lib/pageRoutes'
import 'virtual:uno.css'
import './styles/index.css'

type Page = typeof eagerPages[string]['default']
type Frame = typeof staticArticleLayout

function pageElement(path: string, Page: Page, ArticleLayout: Frame) {
  const entry = getArticleEntry(path)
  if (entry?.article.status !== 'published') return <Page />
  if (!ArticleLayout) throw new Error(`Missing article layout for ${path}`)
  return <ArticleLayout {...entry}><Page /></ArticleLayout>
}

async function loadRoutes(): Promise<RouteObject[]> {
  const currentPath = normalizeRoute(window.location.pathname)
  const routes = await Promise.all(Object.entries(lazyPages).map(async ([filename, load]) => {
    const path = pagePathToRoute(filename)
    const resolve = async () => {
      const reader = !import.meta.env.SSR && getArticleEntry(path)?.article.status === 'published'
        ? import('./component/ArticleLayout') : undefined
      const [layout, page] = await Promise.all([reader, load()])
      return { element: pageElement(path, page.default, layout?.default) }
    }
    return normalizeRoute(path) === currentPath ? { path, ...await resolve() } : { path, lazy: resolve }
  }))
  // Unknown URLs are handled by the host on direct visits.
  return [...routes, { path: '*', element: <NotFound /> }]
}

function createApplication(routes: RouteObject[]) {
  return viteReactStatic({ routes: [{ path: '/', element: <Layout />, errorElement: <RouteError />, children: routes }] })
}

// The Vite plugin emits eager imports only for SSG, so no async import cycle
// can block static generation and no article body enters the shared browser entry.
export const createRoot = import.meta.env.SSR ? createApplication(Object.entries(eagerPages).map(([filename, module]) => {
  const path = pagePathToRoute(filename)
  return { path, element: pageElement(path, module.default, staticArticleLayout) }
})) : undefined

// Finish evaluating the browser entry before awaiting page imports.
if (!import.meta.env.SSR) void loadRoutes().then(createApplication)
