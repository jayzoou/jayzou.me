import { Link } from 'react-router-dom'
import { mainLinks } from '../lib/navLinks'

export function NotFound() {
  return <div className="route-fallback">
    <h1>页面不存在</h1>
    <p>这个地址没有对应的内容，可能已被移动或从未发布。</p>
    <p><Link to={mainLinks[0].to}>浏览文章</Link> · <Link to="/">回到首页</Link></p>
  </div>
}

export function RouteError() {
  return <div className="route-fallback">
    <h1>页面暂时无法显示</h1>
    <p>渲染这个页面时出了问题，可以重试或回到首页。</p>
    <p><button type="button" className="article-action" onClick={() => window.location.reload()}>重新加载</button> · <a href="/">回到首页</a></p>
  </div>
}