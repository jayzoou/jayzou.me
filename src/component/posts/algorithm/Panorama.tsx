import { ArrowUpRight, ChartNoAxesColumn, ChevronDown, GitFork, Layers3, ListOrdered, ScanSearch } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { getArticle, getCategory, type Article } from '../../../content/catalog'
import { readArticleListOrigin } from '../../../lib/articleNavigation'
import './directory.css'

const branches = [
  ['find', '更快找到', '用编号，还是用顺序？', ScanSearch],
  ['reuse', '避免重算', '上一步能留下什么？', Layers3],
  ['order', '安排先后', '下一次该轮到谁？', ListOrdered],
  ['keep', '留下候选', '哪些数据可以提前放弃？', ChartNoAxesColumn],
  ['split', '拆开问题', '缩小一圈，能用同样的办法吗？', GitFork],
] as const

const category = getCategory('algorithm')
const experiments = category.articles.filter(a => a.status === 'published' && a.experiment)

function Sketch({ path }: { path: string }) {
  const slug = path.split('/').at(-1)
  const tree = ['heap', 'tree_binary', 'tree'].includes(slug ?? '')
  return <svg className="am-sketch" viewBox="0 0 64 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    {tree ? <>
      <path d="M14 21L32 7L50 21M5 34L14 21L23 34M41 34L50 21L59 34" opacity=".55"/>
      {[[32,7],[14,21],[50,21],[5,34],[23,34],[41,34],[59,34]].map(([x,y],i) =>
        <circle key={i} cx={x} cy={y} r="3.5" fill={(slug === 'heap' ? i < 3 : slug === 'tree' ? i >= 3 : [0,2,5].includes(i)) ? 'currentColor' : '#282d30'} />)}
    </> : slug === 'recursion' ? [0,1,2,3].map(i =>
      <rect key={i} x={6+i*6} y={3+i*4} width={52-i*12} height={34-i*8} rx="3" opacity={.35+i*.2} />)
      : slug === 'stack_base' ? [0,1,2].map(i => <rect key={i} x="13" y={4+i*12} width="38" height="8" rx="2" fill="currentColor" opacity={1-i*.29} />)
      : slug === 'stack_practice' ? [0,1,2].map(i => <g key={i} transform={'translate(0 '+i*12+')'}>
        <rect x="6" y="4" width="51" height="7" rx="2" opacity=".45" />
        <rect x="6" y="4" width={[23,40,13][i]} height="7" rx="2" fill="currentColor"/>
      </g>)
      : slug === 'hash' ? [0,1,2].map(i => <g key={i} transform={'translate(0 '+(i*13)+')'} opacity={i===1 ? 1 : .5}>
        <circle cx="11" cy="7" r="4"/><path d="M19 7H38M34 3L38 7L34 11"/><rect x="43" y="3" width="15" height="8" rx="2" fill="currentColor"/>
      </g>) : <>
        {[0,1,2,3,4].map(i => {
          const bar = slug?.includes('stack') || slug === 'monotonic_queue'
          const height = bar ? (slug === 'monotonic_queue' ? 29-i*5 : [11,19,8,30,17][i]) : 12
          return <rect key={i} x={4+i*12} y={bar ? 35-height : 14} width="8" height={height} rx="2" fill="currentColor"
            opacity={(bar ? height > 17 : slug === 'array' ? [1,3].includes(i) : slug === 'binary_search' ? i===2 : i>0 && i<4) ? 1 : .34} />
        })}
        {slug === 'binary_search' && <path d="M5 8H26L22 4M59 32H38L42 36"/>}
        {slug === 'array' && <path d="M20 2V10L16 6M44 38V30L48 34"/>}
        {slug === 'sliding_window' && <rect x="12" y="8" width="40" height="24" rx="4"/>}
        {slug === 'chain' && <path d="M8 10V5H56V10M8 30V35H56V30"/>}
      </>}
  </svg>
}

type Props = {
  home?: { query: string; branch: string; change: (key: string) => void; matches: (a: Article) => boolean }
  modal?: boolean
}

export function Panorama({ home, modal }: Props) {
  const location = useLocation()
  const current = getArticle(location.pathname)
  const [selected, select] = useState<string>(current?.experiment?.branch || 'find')
  const nav = useRef<HTMLElement>(null)
  const navigation = useNavigationType()
  const origin = readArticleListOrigin(location.state, category.path)
  const target = home && navigation !== 'POP' ? origin?.articlePath : undefined
  const active = home?.branch ?? selected
  const all = active === 'all'
  const filtering = !!home?.query
  const visible = home ? experiments.filter(home.matches) : experiments

  useLayoutEffect(() => {
    if (modal) return
    const { labFork, labLast } = window.history.state ?? {}
    if (typeof labFork === 'string') select(labFork)
    const path = target || labLast
    if (!path) return
    const frame = requestAnimationFrame(() => {
      const link = Array.from(nav.current?.querySelectorAll('a') ?? []).find(a => a.dataset.article === path)
      link?.focus({ preventScroll: true })
      if (target) link?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [modal, target])

  function change(key: string) {
    if (home) home.change(key)
    else {
      select(key)
      if (!modal) window.history.replaceState({ ...window.history.state, labFork: key }, '')
    }
  }

  if (!visible.length) return home?.matches(category.articles[0]) ? null : <p role="status">没有匹配的文章，试试其他关键词。</p>
  return <nav ref={nav} className="am-map" aria-label="算法全景图" data-knowledge-exclude="">
    <div className="am-top">
      <strong>{filtering ? '匹配的实验' : '想省掉哪一步？'}</strong>
      <small>{visible.length} 个实验</small>
      {!filtering && <button aria-pressed={all} onClick={() => change(all ? current?.experiment?.branch ?? 'find' : 'all')}>{all ? '按分支查看' : '展开全部'}</button>}
    </div>
    <div className="am-tree">
      {branches.map(([key, label, tip, Icon]) => {
        const open = filtering || all || active === key
        const leaves = visible.filter(a => a.experiment?.branch === key)
        if (!leaves.length) return null
        return <div className="am-branch" key={key} data-key={key}>
          <button disabled={filtering} aria-expanded={open} aria-controls={'lab-' + key} onClick={() => change(open && !all ? 'none' : key)}>
            <Icon aria-hidden size={19} />{label}<span>{tip}</span><small>{leaves.length}</small><ChevronDown aria-hidden size={16}/>
          </button>
          <div className="am-leaves" id={'lab-' + key} hidden={!open}>
            {leaves.map(({ path, title, experiment }) => {
              const here = current?.path === path
              return <Link key={path} to={path + '/'} title={title} data-article={path}
                aria-current={here ? 'page' : undefined}
                state={home ? { articleList: { path: category.path, search: location.search, articlePath: path } } : undefined}
                onClick={event => {
                  if (here) {
                    event.preventDefault()
                    event.currentTarget.closest('dialog')?.close()
                  } else if (!modal) window.history.replaceState({ ...window.history.state, labLast: path }, '')
                }}>
                <Sketch path={path} />
                <span><strong>{experiment?.method}</strong>{experiment?.condition}</span>
                {here ? <small>当前</small> : <ArrowUpRight aria-hidden size={17}/>}
              </Link>
            })}
          </div>
        </div>
      })}
    </div>
  </nav>
}
