import { useContext, useRef, type KeyboardEvent } from 'react'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'

const TableOfContents = ({ compact = false }: { compact?: boolean }) => {
  const { headings, activeId } = useContext(articleHeadingsContext)
  const disclosure = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const activeHeading = headings.find(heading => heading.id === activeId)
  const activeSection = activeHeading?.parentId || activeId

  if (!headings.length) return null

  const close = () => {
    if (disclosure.current) disclosure.current.open = false
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !disclosure.current?.open) return
    close()
    trigger.current?.focus()
  }
  const renderHeading = (heading: Heading) => <li key={heading.id} className={heading.parentId ? 'toc-item toc-subsection' : 'toc-item'}>
    <a href={`#${heading.id}`} aria-current={activeId === heading.id ? 'location' : undefined}
      className={activeSection === heading.id ? 'toc-current-section' : undefined}
      onClick={compact ? close : undefined}>{heading.text}</a>
  </li>
  const visible = compact ? headings : headings.filter(heading => !heading.parentId || heading.parentId === activeSection)
  const links = <ul className="toc-list">{visible.map(renderHeading)}</ul>

  return compact ? <details ref={disclosure} className="toc-compact" onKeyDown={onKeyDown} onToggle={event => {
    if (!event.currentTarget.open) return
    const panel = event.currentTarget.querySelector<HTMLElement>('.toc-panel')
    const current = panel?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!panel || !current) return
    const list = panel.getBoundingClientRect()
    const selected = current.getBoundingClientRect()
    if (selected.top < list.top || selected.bottom > list.bottom) {
      panel.scrollTop += selected.top - list.top - (panel.clientHeight - selected.height) / 2
    }
  }} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
  }}>
    <summary ref={trigger} className="article-action">目录</summary>
    <nav className="toc-panel" aria-label="文章目录">{links}</nav>
  </details> : <nav className="toc" aria-label="文章目录">
    <div className="toc-title">目录</div>
    {links}
  </nav>
}

export default TableOfContents
