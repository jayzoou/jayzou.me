import { Link } from 'react-router-dom'
import { articlesPath } from '../lib/pageRoutes'
import Button from './ui/Button'

export function NotFound() {
  return <div className="route-fallback">
    <h1>页面不存在</h1>
    <p>找不到这个地址对应的内容。可以从文章列表继续浏览。</p>
    <div className="route-actions">
      <Link className="ui-button" to={articlesPath}>浏览文章</Link>
      <Link to="/">回到首页</Link>
    </div>
  </div>
}

export function RouteError() {
  return <main className="route-fallback">
    <h1>页面暂时无法显示</h1>
    <p>请重新加载页面。如果问题仍然存在，可以先回到首页。</p>
    <div className="route-actions">
      <Button onClick={() => window.location.reload()}>重新加载</Button>
      <a href="/">回到首页</a>
    </div>
  </main>
}
