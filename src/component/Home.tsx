import { Link } from 'react-router-dom'
import { articlesPath, askPath } from '../lib/pageRoutes'
import { publishedGroups } from '../lib/articleList'
import ArticleRows from './ArticleRows'
import HomeActivity from './HomeActivity'
import './reading.css'

const published = publishedGroups.flatMap(group => group.rows)
const featured = published.flatMap(row => row.article.featured ? [{ ...row, order: row.article.featured.order }] : [])
  .sort((a, b) => a.order - b.order)

export default function Home() {
  return <div className="reading-home">
    <h1>你好，我是 Jay<span>。</span></h1>
    <p>我写前端、算法和 AI，也把难懂的概念做成可以动手试的实验。</p>
    <HomeActivity />
    <section aria-labelledby="featured-title" className="page-list">
      <div className="reading-line">
        <h2 id="featured-title">精选文章</h2>
        <Link to={articlesPath}>全部 {published.length} 篇 <span aria-hidden="true">→</span></Link>
      </div>
      <ArticleRows featured label="精选文章" rows={featured} />
    </section>
    <Link className="reading-ask" to={askPath}>
      <span>找不到想读的内容？</span>
      <strong>问阿橘 <span aria-hidden="true">→</span></strong>
    </Link>
  </div>
}
