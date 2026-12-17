import { useContext, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { guidePresets } from '../../../shared/explore/guide'
import { articles, getArticle } from '../../content/catalog'
import { ExploreActive, ExploreEntry } from '../../lib/explore/entry'
import { mainLinks } from '../../lib/navLinks'
import SkillPreview from '../skills/SkillPreview'

export function HomeSkills() {
  const exploring = useContext(ExploreActive)
  const [expanded, setExpanded] = useState(false)
  return <div className="home-skills" data-expanded={expanded || exploring}>
    <button type="button" aria-expanded={expanded || exploring} aria-controls="home-graph" disabled={exploring}
      onClick={() => setExpanded(!expanded)}>{expanded || exploring ? '收起技能图谱' : '展开技能图谱'}</button>
    <div id="home-graph"><SkillPreview /></div>
  </div>
}

function Search() {
  const [query, setQuery] = useState('')
  const terms = query.trim().toLowerCase().split(/\s+/)
  const results = articles.filter(item => item.status === 'published' &&
    terms.every(term => (item.title + ' ' + item.description).toLowerCase().includes(term)))
    .sort((a, b) => Number(b.title.toLowerCase().includes(terms[0])) - Number(a.title.toLowerCase().includes(terms[0])))
  return <>
    <input type="search" maxLength={120} aria-label="搜索文章标题和摘要" placeholder="搜索标题或摘要，例如闭包、被动语态" value={query}
      onChange={event => setQuery(event.currentTarget.value)} />
    <p role="status">{results.length ? '找到 ' + results.length + ' 篇文章' : '没找到匹配的文章，试试更短的关键词。'}</p>
    <div className="local-results">
      {results.map(item => <Link key={item.path} to={item.path + '/'}>
        <strong>{item.title}</strong><span>{item.description}</span>
      </Link>)}
    </div>
  </>
}

export function Counters() {
  const [likes, setLikes] = useState([0, 0])
  const article = getArticle('/posts/js_core/closure/')
  return <>
    <p>给左边点两次赞，再点右边一次。猜猜两个数字会一样吗？</p>
    <div className="counter-pair">
      {likes.map((count, i) => <button key={i} type="button"
        onClick={() => setLikes(current => current.map((value, index) => index === i ? value + 1 : value))}>
        {i ? '文章 B' : '文章 A'} · 赞 <strong>{count}</strong>
      </button>)}
    </div>
    <p aria-live="polite">{likes.every(Boolean) ? '两个按钮分别计数。原文中，每次调用 createLike() 都会创建一份独立的 count。' : '这里只做本地演示，关闭后重置。'}</p>
    {article?.status === 'published' && <Link state={{ fromChat: true }} to={article.path + '/#heading-8'}>读《{article.title}》· 再创建一个计数器 →</Link>}
  </>
}

type Panel = 'search' | 'counter'
function LocalPanel({ panel, close }: { panel: Panel; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    element.querySelector('input')?.focus()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="local-panel" aria-labelledby="local-title" onCancel={close}>
    <header>
      <h2 id="local-title">{panel === 'search' ? '找一篇文章' : '试试点赞计数器'}</h2>
      <button type="button" onClick={() => { dialog.current?.close(); close() }}>关闭</button>
    </header>
    <small>站内直达 · 未调用模型</small>
    {panel === 'search' ? <Search /> : <Counters />}
  </dialog>
}

const icons = {
  search: <><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></>,
  counter: <path d="M12 21 3.8 12.5C-2 6 6 0 12 6c6-6 14 0 8.2 6.5Z"/>,
  guide: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2.7 5.3L8 16l2.7-5.3Z"/></>,
}

export function Shortcuts({ compact }: { compact: boolean }) {
  const open = useContext(ExploreEntry)
  const active = useContext(ExploreActive)
  const [panel, setPanel] = useState<Panel>()
  function launch(kind: keyof typeof icons, button: HTMLButtonElement) {
    if (kind === 'guide') {
      if (!active || window.confirm('切换将结束当前实验或导览。要预览五分钟路线吗？'))
        open(button, undefined, { kind: 'guide', goal: guidePresets[0] })
      return
    }
    setPanel(kind)
  }
  return <>
    <div className="local-actions" aria-label="站内直达">
      {(['search', 'counter', 'guide'] as const).map((key, i) => <button key={key} type="button" onClick={event => launch(key, event.currentTarget)}>
        <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[key]}</svg>
        {compact ? ['找文章', '做实验', '逛本站'][i] : ['找一篇文章', '试试点赞计数器', '五分钟逛本站'][i]}
      </button>)}
    </div>
    {panel && <LocalPanel panel={panel} close={() => setPanel(undefined)} />}
  </>
}

export const ReadingLinks = () => mainLinks.map(link => <Link key={link.id} className="chat-browse" to={link.to}>
  {link.id === 'blog' ? '技术文章' : '英语学习'} <span aria-hidden="true">→</span>
</Link>)
