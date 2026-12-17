import { ArrowRight, Search } from 'lucide-react'
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { getCategory, type Article } from '../../../content/catalog'
import { readArticleListOrigin } from '../../../lib/articleNavigation'
import { Panorama } from './Panorama'

const category = getCategory('algorithm')
const intro = category.articles[0]
const subscribe = () => () => {}
const clean = (text: string) => text.toLowerCase().replace(/\s+/g, '')

export function Directory() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigation = useNavigationType()
  const start = useRef<HTMLAnchorElement>(null)
  // Initial hydration matches the query-free static page. Back restores the full list before scroll restoration.
  const ready = useSyncExternalStore(subscribe, () => true, () => false)
  const query = ready ? params.get('q') || '' : ''
  const branch = ready ? params.get('branch') || 'find' : 'find'
  const target = readArticleListOrigin(location.state, category.path)?.articlePath
  useLayoutEffect(() => {
    if (ready && target === intro.path && navigation !== 'POP') start.current?.focus()
  }, [ready, target, navigation])
  function update(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true })
  }
  function matches(a: Article) {
    const fields = [a.title, a.description, a.experiment?.method, a.experiment?.condition]
    const haystack = clean(fields.join(' '))
    return query.trim().split(/\s+/).every(term => haystack.includes(clean(term)))
  }
  return <div className="am-directory">
    <div className="am-head">
      <h1>{category.page?.title ?? category.label}</h1>
      <label><Search size={16} aria-hidden/><input type="search" value={query} aria-label="筛选算法文章" placeholder="搜算法或问题" onChange={e => update('q', e.target.value)} /></label>
    </div>
    {matches(intro) && <Link to={intro.path + '/'} className="am-start" ref={start}
      state={{ articleList: { path: category.path, search: location.search, articlePath: intro.path } }}>
      <span><small>从这里开始</small><strong>{intro.title}</strong>四条订单，为什么比较了十次？</span>
      <svg viewBox="0 0 144 62" aria-hidden="true">
        {[0,1].map(n => <g key={n} transform={'translate(' + (n*86) + ' 3)'}>
          {Array.from({length:16},(_,i) => <rect x={i%4*15} y={Math.floor(i/4)*15} width="11" height="11" rx="2.5"
            fill={i%5 === 0 ? '#90e2c0' : !n && i%4<i/4 ? '#f5b67c' : '#ffffff16'} key={i}/>)}
        </g>)}
        <path d="M63 31H79M73 25L79 31L73 37" stroke="#bfd4e5" strokeWidth="1.8" fill="none"/>
      </svg>
      <ArrowRight aria-hidden size={20}/>
    </Link>}
    <Panorama home={{ query: query.trim(), branch, change: key => update('branch', key), matches }} />
  </div>
}
