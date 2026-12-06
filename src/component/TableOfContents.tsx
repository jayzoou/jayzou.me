import { useContext, useEffect, useRef, type MouseEvent } from 'react'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'

function revealCurrent(panel: HTMLElement | null) {
  const current = panel?.querySelector<HTMLElement>('[aria-current="location"]')
  if (!panel || !current) return
  const list = panel.getBoundingClientRect()
  const selected = current.getBoundingClientRect()
  if (selected.top < list.top || selected.bottom > list.bottom) {
    panel.scrollTop += selected.top - list.top - (panel.clientHeight - selected.height) / 2
  }
}

const TableOfContents = ({ compact = false }: { compact?: boolean }) => {
  const { headings, activeId } = useContext(articleHeadingsContext)
  const disclosure = useDetailsDismissal()
  const panel = useRef<HTMLElement>(null)
  const scrollFrame = useRef<number>(0)
  const activeHeading = headings.find(heading => heading.id === activeId)
  const activeSection = activeHeading?.parentId || activeId

  useEffect(() => {
    if (!compact) revealCurrent(panel.current)
  }, [activeId, compact, headings])
  useEffect(() => () => {
    if (!scrollFrame.current) return
    cancelAnimationFrame(scrollFrame.current)
    delete document.documentElement.dataset.shortAnchorScroll
  }, [])

  if (!headings.length) return null

  const jump = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const target = document.getElementById(id)
    if (!target) return
    if (disclosure.ref.current) disclosure.ref.current.open = false
    if (Math.abs(target.getBoundingClientRect().top) < window.innerHeight * 1.5 && location.hash !== event.currentTarget.hash) {
      document.documentElement.dataset.shortAnchorScroll = 'true'
      cancelAnimationFrame(scrollFrame.current)
      scrollFrame.current = requestAnimationFrame(() => {
        delete document.documentElement.dataset.shortAnchorScroll
        scrollFrame.current = 0
      })
    }
    target.tabIndex = -1
    target.focus({ preventScroll: true })
  }

  const renderHeading = (heading: Heading) => <li key={heading.id} className={heading.parentId ? 'toc-item toc-subsection' : 'toc-item'}>
    <a href={`#${heading.id}`} aria-current={activeId === heading.id ? 'location' : undefined}
      className={activeSection === heading.id ? 'toc-current-section' : undefined}
      onClick={event => jump(event, heading.id)}>{heading.text}</a>
  </li>
  const visible = compact ? headings : headings.filter(heading => !heading.parentId || heading.parentId === activeSection)
  const links = <ul className="toc-list">{visible.map(renderHeading)}</ul>

  return compact ? <details className="toc-compact" {...disclosure} onToggle={event => {
    if (event.currentTarget.open) revealCurrent(panel.current)
  }}>
    <summary className="article-action">目录</summary>
    <nav ref={panel} className="toc-panel" aria-label="文章目录">{links}</nav>
  </details> : <nav ref={panel} className="toc" aria-label="文章目录">
    <div className="toc-title">目录</div>
    {links}
  </nav>
}

export default TableOfContents
