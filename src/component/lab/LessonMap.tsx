import { Map as MapIcon, X } from 'lucide-react'
import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useChapterJump } from '../../lib/useChapterJump'
import { articleHeadingsContext } from '../articleHeadingsContext'
import './map.css'

export function MapActions({ title, mobileTitle = '全景图', open, children }: {
  title: string; mobileTitle?: string; open: () => void; children?: ReactNode
}) {
  const { headings } = useContext(articleHeadingsContext)
  const [menus, setMenus] = useState<{ side: Element; top: Element }>()
  useEffect(() => {
    if (!headings.length) return
    const side = document.querySelector('.content-with-toc > .toc')
    const top = document.querySelector('main .article-actions')
    if (side && top) setMenus({ side, top })
  }, [headings])
  if (!menus) return null
  return <>
    {createPortal(<button type="button" className="map-shortcut" aria-haspopup="dialog" onClick={open}>
      <strong><MapIcon size={16} aria-hidden />{title}</strong>
      {children}
    </button>, menus.side)}
    {createPortal(<button type="button" className="article-action map-mobile" aria-haspopup="dialog"
      onClick={open}>{mobileTitle}</button>, menus.top)}
  </>
}

export function LessonMap({ title, dismiss, children, className = '', area }: {
  title: string; dismiss: () => void; children: ReactNode; className?: string; area?: number
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return <dialog className="lesson-map" ref={ref} aria-label={title} data-knowledge-exclude=""
    onClose={event => { if (!event.currentTarget.open) dismiss() }}
    onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
    <header>
      <strong><MapIcon size={18} aria-hidden />{title}</strong>
      <button type="button" aria-label="关闭全景图" title="关闭全景图" onClick={() => ref.current?.close()}><X size={20} aria-hidden /></button>
    </header>
    <div className={'map-content ' + className} data-area={area}>{children}</div>
  </dialog>
}

export function MapChapter({ chapter, children }: { chapter: number; children: ReactNode }) {
  const jump = useChapterJump()
  const id = 'heading-' + chapter
  return <a className="map-chapter" href={'#' + id} onClick={event => jump(event, id, () => {
    event.currentTarget.closest('dialog')?.close()
  })}>{children}</a>
}
