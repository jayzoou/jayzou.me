import { Link } from 'react-router-dom'
import { featuredOrder, startsFeaturedSeries } from '../content/catalog'
import { articlesPath, askPath } from '../lib/pageRoutes'
import { publishedGroups } from '../lib/articleList'
import ArticleRows from './ArticleRows'
import HomeActivity from './HomeActivity'
import HomeInvite from './HomeInvite'
import './reading.css'

const published = publishedGroups.flatMap(group => group.rows)
const seriesStarts = published.filter(({ article }) => startsFeaturedSeries(article))
const featured = published.flatMap(row => {
  const order = featuredOrder(row.article)
  return order === undefined ? [] : [{ ...row, order }]
}).sort((a, b) => a.order - b.order)

export default function Home() {
  const all = <Link to={articlesPath}>全部 {published.length} 篇 <span aria-hidden="true">→</span></Link>
  return <div className="reading-home">
    <h1>你好，我是 Jay<span>。</span></h1>
    <HomeInvite />
    <HomeActivity />
    {seriesStarts.length > 0 && <section aria-labelledby="series-title" className="page-list">
      <div className="reading-line">
        <h2 id="series-title">系列阅读</h2>
        {all}
      </div>
      <ArticleRows variant="series" label="系列阅读" rows={seriesStarts} />
    </section>}
    {featured.length > 0 && <section aria-labelledby="featured-title" className="page-list">
      <div className="reading-line">
        <h2 id="featured-title">精选文章</h2>
        {!seriesStarts.length && all}
      </div>
      <ArticleRows variant="featured" label="精选文章" rows={featured} />
    </section>}
    <Link className="reading-ask" to={askPath}>
      <span>找不到想读的内容？</span>
      <strong>问阿橘 <span aria-hidden="true">→</span></strong>
    </Link>
  </div>
}
