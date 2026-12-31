import { Bookmark, ChevronDown, ChevronUp, List, PanelLeftClose, X } from 'lucide-react'
import { useContext, useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { useChapterJump } from '../lib/useChapterJump'
import { articleHeadingsContext, visibleHeadings, type Heading } from './articleHeadingsContext'
import { useDetailsDismissal } from '../lib/useDetailsDismissal'

function revealCurrent(panel: HTMLElement | null) {
  if (!panel?.clientHeight || panel.scrollHeight <= panel.clientHeight) return
  const current = panel.querySelector<HTMLElement>('[aria-current="location"]')
  if (!current) { panel.scrollTop = 0; return }
  const list = panel.getBoundingClientRect()
  const selected = current.getBoundingClientRect()
  const header = panel.querySelector('.toc-title')?.clientHeight ?? 0
  if (selected.top < list.top + header || selected.bottom > list.bottom) {
    panel.scrollTop += selected.top - list.top - (panel.clientHeight + header - selected.height) / 2
  }
}

function fitMenu(panel: HTMLElement) {
  const bar = panel.offsetParent?.getBoundingClientRect()
  if (!bar) return
  const below = window.innerHeight - bar.bottom
  const above = below < Math.min(260, window.innerHeight * .6) && bar.top > below
  panel.toggleAttribute('data-above', above)
  panel.style.setProperty('--menu-space', (above ? bar.top : below) + 'px')
}

const TableOfContents = ({ compact = false }: { compact?: boolean }) => {
  const { headings, activeId, remember, bookmark } = useContext(articleHeadingsContext)
  const panel = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const marks = !compact && !expanded
  const disclosure = useDetailsDismissal(() => {
    if (!panel.current) return
    fitMenu(panel.current)
    revealCurrent(panel.current)
  })
  const { activeSection, visible } = visibleHeadings(headings, activeId, true)
  useLayoutEffect(() => {
    if (!compact || disclosure.ref.current?.open) revealCurrent(panel.current)
  }, [activeId, compact, headings, disclosure.ref, expanded])

  const go = useChapterJump()
  const jump = (event: MouseEvent<HTMLAnchorElement>, id: string) => go(event, id, () => {
    remember()
    if (disclosure.ref.current) disclosure.ref.current.open = false
  })

  if (headings.length < 2) return null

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
  const count = index < 0 ? `共 ${sections.length} 节` : `${index + 1} / ${sections.length}`
  const current = headings.find(heading => heading.id === activeId)
  const saved = bookmark?.saved
  const links = !marks && <>
    {bookmark && (current || saved || bookmark.error) && <div className="toc-bookmark" aria-live="polite">
      {saved && (bookmark.match
        ? <button type="button" title={saved.heading} onClick={() => {
          remember()
          if (disclosure.ref.current) disclosure.ref.current.open = false
          bookmark.restore()
        }}>继续读 · {saved.heading}</button>
        : <span>书签章节已更改</span>)}
      {saved && <button type="button" aria-label="删除本机书签" onClick={() => bookmark.write()}><X size={15} /></button>}
      {current && <button type="button" onClick={() => bookmark.write(current)}>
        <Bookmark size={14} aria-hidden />{saved ? '更新书签' : '在本机记住这里'}
      </button>}
      {bookmark.error && <span>无法更新本机书签</span>}
    </div>}
    <ul id={listId} className="toc-list">{visible.map(renderHeading)}</ul>
  </>
  const steps = !marks && sections.length > 1 && <div className="toc-steps">{step(-1)}{step(1)}</div>

  return compact ? <details className="toc-compact" {...disclosure}>
    <summary className="article-action" data-bookmarked={!!saved || undefined}><span>目录</span>
      {index >= 0 && <span className="toc-position">{index + 1}/{sections.length}</span>}
    </summary>
    <nav ref={panel} className="toc-panel" aria-label="文章目录" onMouseDown={event => {
      // WebKit otherwise focuses <main> on press. The resulting blur closes
      // the disclosure before the matching click can reach its link.
      if (event.button === 0 && event.target instanceof Element && event.target.closest('a, button')) event.preventDefault()
    }}>
      <div className="toc-title"><strong>目录</strong><span>{count}</span>{steps}</div>
      {links}
    </nav>
  </details> : <nav ref={panel} className="toc" aria-label="文章目录" data-marks={marks || undefined}
    onKeyDown={event => {
      if (event.key === 'Escape' && expanded) {
        event.preventDefault()
        setExpanded(false)
        toggle.current?.focus({ preventScroll: true })
      }
    }}>
    <div className="toc-title">
      <button type="button" ref={toggle} className="toc-toggle" data-bookmarked={!!saved || undefined} aria-expanded={expanded} aria-controls={listId}
        aria-label={expanded ? '收起目录' : '展开目录'} onClick={() => setExpanded(value => !value)}>
        {marks ? <List size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
        {marks ? '目录' : '收起'}
      </button>
      {expanded && <><span>{count}</span>{steps}</>}
    </div>
    {marks ? <ol id={listId} className="toc-marks">
      {sections.map((heading, i) => <li key={heading.id}>
        <a href={'#' + heading.id} aria-current={index === i ? 'location' : undefined}
          data-past={i < index || undefined} onClick={event => jump(event, heading.id)}>
          <span className="toc-preview">{heading.text}</span>
          {index === i && <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>}
        </a>
      </li>)}
    </ol> : links}
  </nav>
}

export default TableOfContents
