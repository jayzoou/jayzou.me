import { Link, useLocation } from 'react-router-dom'
import type { Article, Category } from '../content/catalog'
import { readArticleListOrigin } from '../lib/articleNavigation'
import ArticleReturnLink from './ArticleReturnLink'

const ArticlePagination = ({ article, category }: { article: Article; category: Category }) => {
  const branch = article.experiment?.branch
  const published = category.articles.filter(item => item.status === 'published' && (!branch || item.experiment?.branch === branch))
  const index = published.indexOf(article)
  const previous = index > 0 ? published[index - 1] : undefined
  const next = published[index + 1]
  const origin = readArticleListOrigin(useLocation().state, category.path)
  const state = origin && { articleList: origin }

  return <nav className="article-pagination" aria-label="继续阅读">
    {(previous || next) && <div className="article-neighbors">
      {previous && <Link to={previous.path + '/'} state={state} rel="prev">
        <span>{branch ? '← 同一分支' : '← 上一篇'}</span><strong>{previous.title}</strong>
      </Link>}
      {next && <Link to={next.path + '/'} state={state} rel="next">
        <span>{branch ? '同一分支 →' : '下一篇 →'}</span><strong>{next.title}</strong>
      </Link>}
    </div>}
    <ArticleReturnLink categoryPath={category.path} className="article-back">返回{category.label}目录</ArticleReturnLink>
  </nav>
}

export default ArticlePagination
