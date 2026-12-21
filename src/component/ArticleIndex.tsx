import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { publishedGroups, useArticleFilters } from '../lib/articleList'
import { askPath } from '../lib/pageRoutes'
import { useCategoryIndicator } from '../lib/useCategoryIndicator'
import ArticleRows from './ArticleRows'
import Button from './ui/Button'
import SearchField from './ui/SearchField'
import './reading.css'

export default function ArticleIndex() {
  const { categoryId, query, matches, onSearch, select } = useArticleFilters()
  const search = useRef<HTMLFormElement>(null)
  const all = useRef<HTMLButtonElement>(null)
  const selected = publishedGroups.find(group => group.category.id === categoryId)
  const active = selected?.category.id ?? ''
  const { indicator, rememberPosition } = useCategoryIndicator(active)
  const groups = publishedGroups.map(({ category, rows }) => ({ category, rows: rows.filter(matches) }))
  const visible = groups.filter(group => group.rows.length && (!selected || selected.category === group.category))
  const total = groups.reduce((sum, group) => sum + group.rows.length, 0)
  const count = visible.reduce((sum, group) => sum + group.rows.length, 0)
  const scope = selected?.category.label ?? '全部'

  function choose(id: string) {
    if (id !== active) rememberPosition()
    select(id)
  }

  return <div className="article-index">
    <div className="index-heading">
      <h1>全部文章</h1>
      <form ref={search} role="search" onSubmit={event => {
        event.preventDefault()
        search.current?.querySelector('input')?.blur()
      }}>
        <SearchField label="搜索全部文章" placeholder="搜索标题、摘要或主题" value={query} onChange={onSearch} />
      </form>
    </div>
    <div role="group" aria-label="按分类筛选" className="index-filters">
      <button type="button" ref={all} aria-pressed={!selected} onClick={() => choose('')}>
        全部 <span className="index-count">{total}</span>
        {!selected && <span ref={indicator} className="category-indicator" aria-hidden />}
      </button>
      {groups.map(({ category, rows }) =>
        <button key={category.id} type="button" aria-pressed={selected?.category === category}
          onClick={() => choose(category.id)}>
          {category.label} <span className="index-count">{rows.length}</span>
          {selected?.category === category && <span ref={indicator} className="category-indicator" aria-hidden />}
        </button>)}
    </div>
    <p role="status" className={query.trim() || !count ? 'index-result' : 'sr-only'}>
      {count ? `${scope} · 找到 ${count} 篇文章` : selected ? `「${scope}」里没有匹配的文章` : '没有匹配的文章'}
    </p>
    {!count && <div className="index-empty">
      <p>{total ? `其他分类有 ${total} 篇匹配，试试扩大范围。` : '试试更短的关键词，或让阿橘帮你找。'}</p>
      <Button onClick={() => {
        if (total) {
          choose('')
          all.current?.focus()
        } else {
          onSearch('')
          search.current?.querySelector('input')?.focus()
        }
      }}>{total ? '查看全部分类' : '清除关键词'}</Button>
      <Link to={askPath}>问阿橘 <span aria-hidden="true">→</span></Link>
    </div>}
    {visible.map(({ category, rows }) =>
      <section className="page-list" key={category.id} aria-labelledby={'group-' + category.id}>
        <div className="reading-line">
          <h2 id={'group-' + category.id}>{category.label}</h2>
          {!category.articles.some(article => article.path === category.path) &&
            <Link to={category.path} aria-label={category.page?.title ?? `进入分类 ${category.label}`}>
              {category.page?.title ?? '进入分类'} <span aria-hidden="true">→</span>
            </Link>}
        </div>
        {selected && !query.trim() && <p className="category-description">{category.description}</p>}
        <ArticleRows variant="index" searching={!!query.trim()} label={category.label + '文章'} rows={rows} />
      </section>)}
    {count > 0 && <div className="index-footer">
      <Link to={askPath}>问阿橘 <span aria-hidden="true">→</span></Link>
      <button type="button" onClick={() => {
        window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        all.current?.focus({ preventScroll: true })
      }}>返回筛选 <span aria-hidden="true">↑</span></button>
    </div>}
  </div>
}
