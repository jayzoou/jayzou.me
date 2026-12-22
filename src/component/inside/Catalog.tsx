import { useState } from 'react'
import { ArrowUpRight, FileText, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getPageMetadata } from '../../content/catalog'
import { articleRows as articles, publishedGroups, searchRows } from '../../lib/articleList'
import { directions, rank, spaceParams, topicName, weight, type Selection } from '../../lib/articleTopics'
import { useTrial } from './useTrial'
import { pin } from './scenes'
import Scene, { type ExampleProps } from './Scene'
import s from './Guide.module.css'
import x from './Examples.module.css'


export default function Catalog(props: ExampleProps) {
  const { topic, choose } = props
  const [query, filter] = useState('')
  const [category, change] = useState('')
  const [path, select] = useState('')
  const [percent, setPercent] = useTrial('blend', 50)
  const [intersection, setIntersection] = useTrial('intersection', false)
  // Keep the same Scene mounted when switching between search and ranking.
  if (topic.id === 'vectors') {
    const pair = directions[0]
    const [left, right] = pair
    const choice: Selection = intersection ? { kind: 'topic', ids: [...pair] } : { kind: 'mix', ids: pair, percent }
    const results = rank(choice)
    const target = '/posts/?' + spaceParams('', choice)
    return <Scene {...props} hint="调整比重，或只看交集"
      controls={<Link className={s.action} to={target}>在话题空间看这组结果 →</Link>}>
      <div className={s.mast}><strong>文章排序</strong><span>使用本站文章权重</span></div>
      <div className={x.body}>
        <div data-pin="vectors">
          <label className={x.weights}>
            <span>{topicName(left)}{!intersection && ' ' + (100 - percent) + '%'}</span>
            <span>{topicName(right)}{!intersection && ' ' + percent + '%'}</span>
            <input type="range" aria-label="工具调用的比重" aria-valuetext={percent + '%'}
              min={0} max={100} value={percent} disabled={intersection} onChange={e => setPercent(e.target.valueAsNumber)} />
          </label>
          <div className={x.row}>
            <label className={x.intersection}>
              <input type="checkbox" checked={intersection} onChange={e => setIntersection(e.target.checked)} />只看交集
            </label>
            <button type="button" className={x.reset} onClick={() => { setPercent(50); setIntersection(false) }}>还原</button>
          </div>
        </div>
        <ol className={x.scores} aria-label="文章得分">
          {results.map(hit => {
            const a = weight(hit, left)
            const b = weight(hit, right)
            const scale = intersection ? 6 : 3
            const portion = a * (intersection ? 1 : (100 - percent) / 100)
            return <li key={hit.id}>
              <span>{hit.label}</span>
              <small>{intersection ? a + ' + ' + b : a + ' × ' + (100 - percent) + '% + ' + b + ' × ' + percent + '%'} = <b>{hit.score}</b></small>
              <div aria-hidden><i style={{ width: portion / scale * 100 + '%' }} />
                <i style={{ width: (hit.score - portion) / scale * 100 + '%' }} /></div>
            </li>
          })}
        </ol>
        <small role="status">{intersection ? '两个话题都要有权重，按权重之和排序。' : '取正分前三篇，同分优先看左侧权重。'}</small>
      </div>
    </Scene>
  }

  const matches = searchRows(articles.filter(row => !category || row.category.id === category), query)
  const shown = matches.slice(0, 3)
  const current = shown.find(row => row.article.path === path) ?? shown[0]
  const meta = getPageMetadata(current?.article.path ?? '/posts/')
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  if (query) params.set('q', query)
  const target = '/posts/' + (params.size ? '?' + params : '')
  const controls = topic.id === 'filters' ? <Link className={s.action} to={target}>带着条件去找文章 →</Link>
    : topic.id === 'catalog' ? <button className={s.action} type="button" onClick={() => { filter(''); change('') }}>查看全部 {articles.length} 篇</button>
    : current && <Link to={current.article.path + '/'} className={s.action}>打开所选文章 →</Link>
  return <Scene {...props} controls={controls} hint="搜索、换分类或点文章标题">
    <div className={s.mast}><strong>全部文章</strong><span>索引节选</span></div>
    <div className={x.body}>
      <label className={x.search} data-pin="filters" data-selected={topic.id === 'filters'}>
        <Search size={17} aria-hidden/>
        <input type="search" aria-label="搜索示例文章" placeholder="搜索标题、摘要或话题" value={query}
          onFocus={() => choose('filters')} onChange={e => filter(e.target.value)}/>
      </label>
      <div className={x.row} data-pin="catalog" data-selected={topic.id === 'catalog'}>
        <select value={category} aria-label="示例文章分类" onFocus={() => choose('catalog')} onChange={e => { change(e.target.value); choose('catalog') }}>
          <option value="">全部分类</option>
          {publishedGroups.map(({ category }) => <option key={category.id} value={category.id}>{category.label}</option>)}
        </select>
        <span aria-live="polite">共 {matches.length} 篇{matches.length > 3 ? ' · 展示前 3 篇' : ''}</span>
      </div>
      <div className={x.list} data-pin="lazy" data-selected={topic.id === 'lazy'}>
        {shown.map(({ article }) => <button type="button" key={article.path} aria-pressed={article === current.article}
          onClick={() => { select(article.path); choose('lazy') }}><FileText size={16}/>{article.title}<ArrowUpRight size={16}/></button>)}
        {!shown.length && <button type="button" onClick={() => { filter(''); change(''); choose('lazy') }}>没有匹配文章，清除筛选</button>}
      </div>
      <button className={x.metadata} {...pin('head', props)}>
        <small>{topic.id === 'filters' ? '筛选网址' : '标签页预览'}</small>
        {topic.id !== 'filters' && <strong>{meta.title}</strong>}
        <code>{topic.id === 'filters' ? decodeURIComponent(target) : meta.canonical}</code>
      </button>
    </div>
  </Scene>
}
