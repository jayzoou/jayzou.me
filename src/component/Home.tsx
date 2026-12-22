import { Link } from 'react-router-dom'
import { featuredOrder, startsFeaturedSeries } from '../content/catalog'
import { homeProjects, projectPath, replyReplay, site } from '../content/projects'
import { articleListPath } from '../lib/pageRoutes'
import { articleRows } from '../lib/articleList'
import ArticleRows from './ArticleRows'
import HomeActivity from './HomeActivity'
import HomeInvite from './HomeInvite'
import './reading.css'

const seriesStarts = articleRows.filter(({ article }) => startsFeaturedSeries(article))
const featured = articleRows.flatMap(row => {
  const order = featuredOrder(row.article)
  return order === undefined ? [] : [{ ...row, order }]
}).sort((a, b) => a.order - b.order)

export default function Home() {
  const all = <Link to={articleListPath}>全部 {articleRows.length} 篇 <span aria-hidden="true">→</span></Link>
  return <div className="reading-home">
    <h1>你好，我是 Jay<span>。</span></h1>
    <p className="home-intro">我做 AI 应用。<span>我的伙伴阿橘，</span><span>就住在这个博客里。</span></p>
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
    <section className="page-list" aria-labelledby="works-title">
      <div className="reading-line">
        <h2 id="works-title">代表作品</h2>
        <Link to="/projects/">全部项目 <span aria-hidden>→</span></Link>
      </div>
      <ul aria-label="代表作品">
        {homeProjects.map(project => <li key={project.id}>
          <Link className="article-row home-work" to={project === site ? replyReplay.href : projectPath(project.id)}>
            <div>
              <h3>{project.title}</h3>
              <p>{project === site ? '回放一次提问，看阿橘怎样找到原文' : project.summary}</p>
            </div>
            <span className="article-row-arrow" aria-hidden>→</span>
          </Link>
        </li>)}
      </ul>
    </section>
  </div>
}
