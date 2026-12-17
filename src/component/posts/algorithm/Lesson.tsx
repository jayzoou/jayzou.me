import { Map as MapIcon, Pause, Play, RotateCcw, X } from 'lucide-react'
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { Link } from 'react-router-dom'
import { getCategory } from '../../../content/catalog'
import { lessonMode } from '../event-loop/lessonMode'
import { Reading } from '../js-core/Reading'
import { Panorama } from './Panorama'
import { mapOpen, type usePlayer } from './usePlayer'
import './experiments.css'

const category = getCategory('algorithm')

export function LabPage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, set] = useState(false)
  const { headings } = useContext(articleHeadingsContext)
  const [menus, setMenus] = useState<{ side: Element; top: Element }>()
  useEffect(() => {
    if (!headings.length) return
    const side = document.querySelector('.content-with-toc > .toc')
    const top = document.querySelector('main .article-actions')
    if (side && top) setMenus({ side, top })
  }, [headings])
  const button = <button className="article-action ax-open" aria-haspopup="dialog" onClick={() => {
    ref.current?.showModal()
    set(true)
  }}><MapIcon size={16} aria-hidden/>全景图</button>
  return <mapOpen.Provider value={open}>
    {menus && createPortal(button, menus.side)}
    {menus && createPortal(button, menus.top)}
    <Reading>
      <dialog ref={ref} aria-label="算法全景图" className="ax-dialog" data-knowledge-exclude=""
        onClick={e => { if (e.target === e.currentTarget) ref.current?.close() }} onClose={() => set(false)}>
        <div>
          <header><Link to={category.path + '/'}>{category.page?.title ?? category.label}</Link>
            <Link to={category.articles[0].path + '/'}>回到总纲</Link>
            <button aria-label="关闭全景图" onClick={() => ref.current?.close()}><X size={20}/></button>
          </header>
          {open && <Panorama modal />}
        </div>
      </dialog>
      {children}
    </Reading>
  </mapOpen.Provider>
}

export function Player({ player, next = '下一步' }: { player: ReturnType<typeof usePlayer>; next?: string }) {
  const { playing, done, index, last, go, toggle } = player
  return <div className="ax-player">
    <div className="al-actions">
      <button disabled={!index} onClick={() => go(index-1)}>上一步</button>
      <button className="al-primary" onClick={() => go(done ? 0 : index+1)}>{done ? '再来一次' : next}</button>
      <button onClick={toggle}>{playing ? <Pause size={14}/> : <Play size={14}/>}{playing ? '暂停' : done ? '重播' : '自动'}</button>
      <button title="重置" aria-label="重置" onClick={() => go(0)}><RotateCcw size={16}/></button>
    </div>
    <div className="ax-track" role="progressbar" aria-label="实验进度" aria-valuemin={0} aria-valuemax={last} aria-valuenow={index}>
      <div style={{width: index/last*100+'%'}}/>
    </div>
  </div>
}

export function Source({ line, children, intro }: { line?: number; children: ReactNode; intro?: string }) {
  const reading = useContext(lessonMode) === 'read'
  const example = intro && <p>{intro}</p>
  if (reading) return <>{example}{children}</>
  return <>
    <details className="ax-code" data-line={line}>
      <summary>看代码</summary>
      {children}
    </details>
    {example}
  </>
}

export function Aliases({ ids }: { ids: number[] }) {
  return <>{ids.map(id => <span className="al-anchor" id={'heading-'+id} key={id}/>)}</>
}

export function Takeaway({ answers, next, question }: { answers: string[]; next: string; question: string }) {
  const article = category.articles.find(a => a.path.endsWith('/'+next))
  return <>
    <dl className="ax-recap">{['要解决什么', '前提是什么', '省掉了什么', '付出的代价'].map((label,i) =>
      <div key={label}><dt>{label}</dt><dd>{answers[i]}</dd></div>)}</dl>
    {article && <Link className="ax-next" to={article.path+(article.experiment ? '/' : '/#heading-26')}>
      <span>{article.experiment ? '换个问题 · '+article.experiment.method : article.title} ↗</span>{question}
    </Link>}
  </>
}
