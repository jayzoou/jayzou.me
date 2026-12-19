import type { ComponentType } from 'react'
import ArticleLayout from './component/ArticleLayout'
import { normalizeRoute } from './lib/pageRoutes'
import { createSite } from './main'

export default function wrap({ path, Page }: { path: string; Page: ComponentType }) {
  return createSite(normalizeRoute(path), Page, ArticleLayout)
}
