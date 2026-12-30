import { useRef, useState } from 'react'
import { List, Orbit } from 'lucide-react'
import { Link } from 'react-router-dom'
import { latestArticles } from '../content/catalog'
import { projects } from '../content/projectGroups'
import { clarifyLikes, recoveryGoal, situation, situations } from '../../shared/ai/discovery'
import { coach, projectPath } from '../content/projects'
import { searchKey } from '../../shared/ai/ranking'
import { articleRows, publishedGroups, searchRows, useArticleFilters, workPages } from '../lib/articleList'
import { askPath } from '../lib/pageRoutes'
import { useCategoryIndicator } from '../lib/useCategoryIndicator'
import ArticleRows from './ArticleRows'
import ArticleSubscription from './ArticleSubscription'
import TopicSpace from './topics/TopicSpace'
import Button from './ui/Button'
import SearchField from './ui/SearchField'
import './reading.css'

export default function ArticleIndex() {
  const filters = useArticleFilters('index')
  const { categoryId, query, onSearch, select, list, showList, explore, ready } = filters
  const search = useRef<HTMLFormElement>(null)
  const filter = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<boolean>()
  const selected = publishedGroups.find(group => group.category.id === categoryId)
  const scope = selected?.category.label ?? '全部'
  const active = selected?.category.id ?? ''
  const latest = !selected && !query.trim()
  const { indicator, rememberPosition } = useCategoryIndicator(active)
  const results = searchRows(articleRows, query)
  const groups = publishedGroups.map(({ category }) => ({ category, rows: results.filter(row => row.category === category) }))
  const visible = selected ? results.filter(row => row.category === selected.category) : results
  const total = results.length
  const count = visible.length
  const key = searchKey(query)
  const works = key ? searchRows(workPages, query) : []
  const scene = situation(query)
  const showCoach = scene === 'coach' || recoveryGoal(query) === 'choose'
  const matches = key ? projects.filter(item => (showCoach && item.id === coach.id) ||
    [item.title, item.id, ...(item.searchTerms ?? [])].some(name => searchKey(name) === key)) : []
  const found = total + matches.length + works.length > 0 || scene === 'clarify'
  const extend = !!selected && found
  const status = [
    count > 0 && `${scope} · 找到 ${count} 篇文章`,
    !count && selected && `「${scope}」里没有匹配的文章`,
    !selected && !found && '没有匹配的文章',
    !selected && scene === 'clarify' && clarifyLikes,
    !selected && matches.length > 0 && `项目 ${matches.length} 个`,
    !selected && works.length > 0 && `交互作品 ${works.length} 项`,
  ].filter(Boolean).join(' · ')
  const ask = <Link to={askPath} state={query.trim() ? { articleQuery: query.trim() } : undefined}>
    问阿橘 <span aria-hidden="true">→</span>
  </Link>

  function choose(id: string) {
    if (id !== active) rememberPosition()
    select(id)
  }

  return <div className="article-index directory-page" data-exploring={!list || undefined} data-static={!ready || undefined}>
    <div className="index-heading directory-heading">
      <h1 aria-label="全部文章"><span>全部</span>文章</h1>
      <div role="group" aria-label="文章浏览方式" className="directory-views">
        <button type="button" aria-pressed={ready ? !list : undefined} onClick={explore}><Orbit size={17} aria-hidden />话题空间</button>
        <button type="button" aria-pressed={ready ? list : undefined} onClick={showList}><List size={17} aria-hidden />全部 {articleRows.length} 篇</button>
      </div>
      <form ref={search} role="search" onSubmit={event => {
        event.preventDefault()
        search.current?.querySelector('input')?.blur()
      }}>
        <SearchField label="搜索全部文章" placeholder={!ready || list ? '搜索文章、话题或项目' : '搜索'} value={query} onChange={onSearch} />
      </form>
    </div>
    {!list && <TopicSpace ready={ready} />}
    {!list && ready && <div className="index-footer">
      {ask}
      <button type="button" onClick={showList}>查看全部 {total} 篇 <span aria-hidden="true">→</span></button>
    </div>}
    {(list || !ready) && <div className="index-directory">
      <details className="category-choice" open={open ?? !!selected} onToggle={event => setOpen(event.currentTarget.open)}>
        <summary ref={filter}>按分类筛选{selected && ' · ' + selected.category.label}</summary>
        <div role="group" aria-label="按分类筛选" className="index-filters">
          <button type="button" aria-pressed={!selected} onClick={() => choose('')}>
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
      </details>
      <p role="status" className={query.trim() || !count ? 'index-result' : 'sr-only'}>
        {status}
      </p>
      {!selected && scene === 'clarify' && <section className="index-projects" aria-label="选择点赞现象">
        <Link to={situations.shared.path + '#' + situations.shared.anchor}>两个都加一 · 看计数器 →</Link>
        <Link to={situations.wrong.path + '#' + situations.wrong.anchor}>只有另一只涨 · 看相册 →</Link>
      </section>}
      {!selected && matches.length > 0 && <section className="index-projects" aria-label="相关项目">
        {matches.map(project => <Link key={project.id} to={projectPath(project.id)}>
          <span>查看项目 · {project.title} <span aria-hidden>→</span></span>
          {project.summary && <span>{project.summary}</span>}
        </Link>)}
      </section>}
      {count > 0 && <section className="page-list compact-index" aria-label={scope}>
        {selected && !query.trim() && <>
          <div className="reading-line"><h2>{scope}</h2></div>
          <p className="category-description">{selected.category.description}</p>
        </>}
        {latest
          ? <ArticleRows variant="latest" label="全部文章" rows={latestArticles} />
          : <ArticleRows variant="index" searching={!!query.trim()} label={scope + '文章'} rows={visible} />}
      </section>}
      {!selected && works.length > 0 && <section className="page-list compact-index" aria-label="相关交互作品">
        {count > 0 && <div className="reading-line"><h2>交互作品</h2></div>}
        <ArticleRows variant="work" searching label="交互作品" rows={works} />
      </section>}
      {!count && <div className="index-empty">
        {extend && <p>{total ? `其他分类有 ${total} 篇匹配，试试扩大范围。` : '相关项目或交互作品在全部分类里。'}</p>}
        {!found && <p>试试更短的关键词，或让阿橘帮你找。</p>}
        <Button onClick={() => {
          if (extend) {
            choose('')
            filter.current?.focus()
          } else {
            onSearch('')
            search.current?.querySelector('input')?.focus()
          }
        }}>{extend ? '查看全部分类' : '清除关键词'}</Button>
        {ask}
      </div>}
      {count > 0 && <ArticleSubscription end={
        <button type="button" onClick={() => {
          window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
          filter.current?.focus({ preventScroll: true })
        }}>返回筛选 <span aria-hidden="true">↑</span></button>
      }>{ask}</ArticleSubscription>}
    </div>}
  </div>
}
