import { Link } from 'react-router-dom'
import type { Article, Category } from '../content/catalog'

const ArticlePagination = ({ article, category }: { article: Article; category: Category }) => {
  const published = category.articles.filter(item => item.status === 'published')
  const index = published.indexOf(article)
  const previous = index > 0 ? published[index - 1] : undefined
  const next = published[index + 1]

  return <nav className="article-pagination" aria-label="继续阅读">
    {(previous || next) && <div className="article-neighbors">
      {previous && <Link to={previous.path} rel="prev">
        <span>← 上一篇</span><strong>{previous.title}</strong>
      </Link>}
      {next && <Link to={next.path} rel="next">
        <span>下一篇 →</span><strong>{next.title}</strong>
      </Link>}
    </div>}
    <Link to={category.path} className="article-back">返回{category.label}目录</Link>
  </nav>
}

export default ArticlePagination
