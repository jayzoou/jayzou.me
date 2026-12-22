import type { Category } from '../content/catalog'
import { publishedGroups, searchRows, useArticleFilters } from '../lib/articleList'
import ArticleRows from './ArticleRows'
import SearchField from './ui/SearchField'

export default function PageList({ category }: { category: Category }) {
  const { query, onSearch } = useArticleFilters()
  const rows = searchRows(publishedGroups.find(group => group.category.id === category.id)?.rows ?? [], query)
  return <div className="page-list">
    <form className="article-search" role="search" onSubmit={event => event.preventDefault()}>
      <SearchField label={`筛选${category.label}文章`} value={query} placeholder="筛选文章" onChange={onSearch} />
    </form>
    {!query.trim() && <p className="category-description">{category.description}</p>}
    {query.trim() && <p className="article-search-results" role="status">{rows.length ? `找到 ${rows.length} 篇文章` : '没有匹配的文章，试试其他关键词。'}</p>}
    {rows.length > 0 && <ArticleRows variant="category" searching={!!query.trim()} label="已发布文章" rows={rows} />}
  </div>
}
