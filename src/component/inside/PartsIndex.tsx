import { useContext, useLayoutEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, Link2, Plus, Search } from 'lucide-react'
import { ExploreActive, ExploreEntry } from '../../lib/explore/entry'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'
import { experiences, findParts, labs, parts, locations, type Target, type Part } from './inventory'
import { sourceUrl } from './evidence'
import TryIt from './TryIt'
import SearchField from '../ui/SearchField'
import { directory, notesFor, spotPath } from './scenes'
import s from './Index.module.css'

function Visit({ target, ready, section }: { target: Target; ready: boolean; section?: string }) {
  const open = useContext(ExploreEntry)
  const active = useContext(ExploreActive)
  if (target === 'cat' || target === 'explore') return <button type="button" disabled={active} onClick={event =>
    open(event.currentTarget, undefined, target === 'cat' ? { kind: 'feature', feature: 'interactive-cat' } : { kind: 'list' })}>
    {active ? '正在探索' : target === 'cat' ? '打开小猫实验' : '打开拆开看看'} →</button>
  if (target === 'docs') return <a href={sourceUrl('docs/architecture.md') + (section ? '#' + section : '')} target="_blank" rel="noreferrer">读架构说明 ↗</a>
  if (target === 'article') return <Link to={ready ? locations.article : '/posts/js_core/?mode=read#heading-9'}>{ready ? '拆解文章生成' : '打开原文'} →</Link>
  if (target in locations) return <Link to={locations[target as keyof typeof locations]}>去站内看看 →</Link>
  const name = experiences[target as keyof typeof experiences]
  return <Link to={'?part=' + target + (target in labs ? '#lab' : '#machine')}>试玩{name} →</Link>
}

function CopyPart({ id }: { id: string }) {
  const { copy, state } = useClipboardFeedback()
  return <button type="button" onClick={() => void copy(new URL('?item=' + id + '#parts', window.location.href).href)}>
    {state === 'copied' ? <Check size={14}/> : <Link2 size={14}/>}
    {state === 'copied' ? '已复制' : state === 'failed' ? '请复制地址栏链接' : '复制链接'}
  </button>
}

type Props = { item?: Part; ready: boolean; params: URLSearchParams }

export default function PartsIndex({ item, ready, params }: Props) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const query = params.get('q') ?? ''
  const results = findParts(query, '')
  const search = !!query.trim() && (!item || results.includes(item))
  const group = item ? directory.find(row => row.items.includes(item))?.id : params.get('section')
  const visible = search ? results : parts

  useLayoutEffect(() => {
    if (!item) return
    const row = document.getElementById('part-' + item.id)
    // ScrollRestoration first resolves legacy #parts links to the index itself.
    const frame = requestAnimationFrame(() => row?.scrollIntoView({ block: 'start', behavior: 'instant' }))
    return () => cancelAnimationFrame(frame)
  }, [item, ready])

  function filter(value: string) {
    void navigate('?q=' + encodeURIComponent(value), { replace: true, preventScrollReset: true })
  }
  function question(p: Part) {
    const selected = item === p
    const visit = typeof p.target === 'string' ? p.target : 'lab' in p.target && p.target.lab
    const params = new URLSearchParams(search ? { q: query } : {})
    if (!selected) params.set('item', p.id)
    else if (!search && group) params.set('section', group)
    return <details className={s.row} key={p.id} id={'part-' + p.id} open={selected}>
      <summary onClick={event => {
        event.preventDefault()
        void navigate('?' + params.toString(), { preventScrollReset: true })
      }}>
        <b>{p.no}</b><span>{p.title}</span><Plus size={17} aria-hidden/>
      </summary>
      <div>
        <p>{p.answer}</p>
        {typeof p.target === 'object' && (ready || p.target.kind === '原文实验') && <TryIt target={p.target} className={s.try}/>}
        {ready && <div className={s.tags}>{p.tags.split(',').map(tag => <button type="button" key={tag}
          onClick={() => { filter(tag); document.getElementById('parts')?.scrollIntoView() }}><Search size={12} aria-hidden/>{tag}</button>)}</div>}
        <small>对应源码</small>
        {p.files.map(path => <a key={path} href={sourceUrl(path)} target="_blank" rel="noreferrer">{path} ↗</a>)}
        <div className={s.visit}>
          {ready && notesFor(p).map(n => selected && n.id === state?.fromSpot
            ? <button key={n.id} type="button" onClick={() => void navigate(-1)}>← 返回刚才的示例</button>
            : <Link key={n.id} to={spotPath(n.id)}>在示例里看{n.label} →</Link>)}
          {visit && <Visit target={visit} ready={ready} section={p.section}/>}
          {selected && <CopyPart id={p.id} />}
        </div>
      </div>
    </details>
  }

  return <section className={s.index} id="parts" aria-labelledby="index-title">
    <div className={s.search}>
      <h2 id="index-title">全站技术 <small aria-live="polite">{visible.length} 个问题</small></h2>
      {ready && <SearchField label="查找功能或技术" placeholder="搜功能、技术或文件名" value={query} onChange={filter}/>}
    </div>
    {ready && <div className={s.tags}>{['原文实验', '拆开看看', '代码示例', '流式输出', 'Shiki', 'Worker', 'SidePages', 'AssetTally', 'SSE'].map(tag =>
      <button key={tag} type="button" aria-pressed={query === tag} onClick={() => filter(tag === query ? '' : tag)}>{tag}</button>)}</div>}
    {search ? <div className={s.matches}>
      {!results.length && <p>没找到相关问题，试试更短的关键词，或清除筛选查看全部。</p>}
      {results.map(question)}
    </div> : directory.map(row => <details key={row.id} className={s.group} open={row.id === group}>
      <summary onClick={event => {
        event.preventDefault()
        const closing = group === row.id
        void navigate('?section=' + (closing ? '' : row.id), { preventScrollReset: true })
      }}>
        <strong>{row.title}</strong>
        <span>{row.stack.map(pair => <span key={pair}>{pair}</span>)}</span>
        <small>{row.items.length} 问</small>
        <ChevronDown size={17} aria-hidden/>
      </summary>
      {(!ready || row.id === group) && row.items.map(question)}
    </details>)}
  </section>
}
