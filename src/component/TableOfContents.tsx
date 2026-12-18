import { ChevronDown, ChevronUp } from 'lucide-react'
import { useContext, useEffect, useRef, type MouseEvent } from 'react'
import { useChapterJump } from '../lib/useChapterJump'
import { articleHeadingsContext, visibleHeadings, type Heading } from './articleHeadingsContext'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'

function revealCurrent(panel: HTMLElement | null) {
  if (!panel) return
  const current = panel.querySelector<HTMLElement>('[aria-current="location"]')
  if (!current) { panel.scrollTop = 0; return }
  const list = panel.getBoundingClientRect()
  const selected = current.getBoundingClientRect()
  const header = panel.querySelector('.toc-title')?.clientHeight ?? 0
  if (selected.top < list.top + header || selected.bottom > list.bottom) {
    panel.scrollTop += selected.top - list.top - (panel.clientHeight + header - selected.height) / 2
  }
}

const TableOfContents = ({ compact = false }: { compact?: boolean }) => {
  const { headings, activeId } = useContext(articleHeadingsContext)
  const panel = useRef<HTMLElement>(null)
  const disclosure = useDetailsDismissal(details => {
    if (!panel.current) return
    if (panel.current.getBoundingClientRect().bottom > window.innerHeight) {
      details.closest('.article-actions')?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    revealCurrent(panel.current)
  })
  const { activeSection, visible } = visibleHeadings(headings, activeId, compact)
  useEffect(() => {
    if (!compact || disclosure.ref.current?.open) revealCurrent(panel.current)
  }, [activeId, compact, headings, disclosure.ref])
  const go = useChapterJump()
  const jump = (event: MouseEvent<HTMLAnchorElement>, id: string) => go(event, id, () => {
    if (disclosure.ref.current) disclosure.ref.current.open = false
  })

  // Keep the reading column in its final position while headings are collected.
  if (!headings.length) return compact ? null : <div className="toc" aria-hidden="true" />

  const sections = headings.filter(heading => !heading.parentId)
  const index = sections.findIndex(heading => heading.id === activeSection)
  const step = (direction: -1 | 1) => {
    const section = sections[index + direction]
    const Icon = direction === 1 ? ChevronDown : ChevronUp
    const label = direction === 1 ? '下一节' : '上一节'
    return section
      ? <a href={'#' + section.id} onClick={event => jump(event, section.id)}
          aria-label={label} title={label + ' · ' + section.text}><Icon size={18} aria-hidden /></a>
      : <span aria-hidden="true"><Icon size={18} /></span>
  }
  const renderHeading = (heading: Heading) => <li key={heading.id} className={heading.parentId ? 'toc-item toc-subsection' : 'toc-item'}>
    <a href={`#${heading.id}`} aria-current={activeId === heading.id ? 'location' : undefined}
      className={activeSection === heading.id ? 'toc-current-section' : undefined}
      onClick={event => jump(event, heading.id)}>{heading.text}</a>
  </li>
  const links = <>
    <div className="toc-title">
      <strong>目录</strong>
      <span>{index < 0 ? `共 ${sections.length} 节` : `${index + 1} / ${sections.length}`}</span>
      {sections.length > 1 && <div className="toc-steps">{step(-1)}{step(1)}</div>}
    </div>
    <ul className="toc-list">{visible.map(renderHeading)}</ul>
  </>

  return compact ? <details className="toc-compact" {...disclosure}>
    <summary className="article-action"><span>目录</span></summary>
    <nav ref={panel} className="toc-panel" aria-label="文章目录">{links}</nav>
  </details> : <nav ref={panel} className="toc" aria-label="文章目录">{links}</nav>
}

export default TableOfContents
