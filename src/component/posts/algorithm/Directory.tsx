import SearchField from '../../ui/SearchField'
import { useSearchParams } from 'react-router-dom'
import { articleMatcher, publishedGroups } from '../../../lib/articleList'
import { useHydrated } from '../../../lib/useHydrated'
import { getCategory } from '../../../content/catalog'
import ArticleRows from '../../ArticleRows'
import Supplement from '../../Supplement'
import { Panorama } from './Panorama'

const category = getCategory('algorithm')
const rows = publishedGroups.find(group => group.category === category)?.rows ?? []

export function Directory() {
  const [params, setParams] = useSearchParams()
  const ready = useHydrated()
  const query = ready ? params.get('q') || '' : ''
  const branch = ready ? params.get('branch') || 'find' : 'find'
  function update(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true })
  }
  const searching = !!query.trim()
  const visible = rows.filter(articleMatcher(query))
  const chapters = visible.filter(row => row.article.series)
  const extras = visible.filter(row => !row.article.series)
  const overview = extras.filter(row => !row.article.experiment)
  const labs = <>
    {overview.length > 0 && <ArticleRows variant="category" label="算法分析" rows={overview} />}
    <Panorama home={{ query: query.trim(), branch, change: key => update('branch', key),
      matches: article => extras.some(row => row.article === article) }} />
  </>

  return <div className="am-directory page-list">
    <div className="am-head">
      <h1>{category.page?.title ?? category.label}</h1>
      <SearchField label="筛选算法文章" value={query} placeholder="搜算法或问题" onChange={value => update('q', value)} />
    </div>
    {!searching && <p className="category-description">{category.description}</p>}
    {!visible.length && <p role="status">没有匹配的文章，试试其他关键词。</p>}
    {chapters.length > 0 && <ArticleRows variant="category" label="算法系列" rows={chapters} searching={searching} />}
    {searching ? labs : <Supplement category={category} count={extras.length}>{labs}</Supplement>}
  </div>
}
