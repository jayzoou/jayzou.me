import type { ComponentType } from 'react'
import { createBrowserRouter, createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import Layout, { NavigationStatus } from './component/Layout'
import { NotFound, RouteError } from './component/RouteFallback'
import { getArticleEntry } from './content/catalog'
import { normalizeRoute, pagePathToRoute } from './lib/pageRoutes'
import 'virtual:uno.css'
import './styles/index.css'

type Reader = typeof import('./component/ArticleLayout').default

function pageElement(path: string, Page: ComponentType, ArticleLayout?: Reader) {
  const entry = getArticleEntry(path)
  if (entry?.article.status !== 'published') return <Page />
  if (!ArticleLayout) throw new Error(`Missing article layout for ${path}`)
  return <ArticleLayout {...entry}><Page /></ArticleLayout>
}

function browserRoutes(current: string, initial?: RouteObject): RouteObject[] {
  const pages = import.meta.glob<{ default: ComponentType }>('/pages/**/*.mdx')
  const routes = Object.entries(pages).map(([file, load]) => {
    const path = normalizeRoute(pagePathToRoute(file))
    if (path === current && initial) return initial
    return { path, lazy: async () => {
      const reader = getArticleEntry(path)?.article.status === 'published'
        ? import('./component/ArticleLayout') : undefined
      const [layout, page] = await Promise.all([reader, load()])
      return { element: pageElement(path, page.default, layout?.default) }
    } }
  })
  return [...routes, { path: '*', element: <NotFound /> }]
}

// SidePages loads this factory once per document. Keep the same initial route
// on both sides, and let React Router resolve other pages on navigation.
export function createSite(path: string, Page?: ComponentType, reader?: Reader) {
  const initial = Page && { path, element: pageElement(path, Page, reader) }
  const children = import.meta.env.SSR ? (initial ? [initial] : []) : browserRoutes(path, initial)
  const routes = [{
    path: '/', element: <Layout />, errorElement: <RouteError />, children,
    hydrateFallbackElement: import.meta.env.DEV ? <NavigationStatus loadingPath={path} /> : undefined,
  }]
  const router = import.meta.env.SSR
    ? createMemoryRouter(routes, { initialEntries: [path] })
    : createBrowserRouter(routes)
  return function Site() {
    return <div id="root" data-server-rendered={import.meta.env.PROD || undefined}>
      <RouterProvider router={router} />
    </div>
  }
}
