import { useLocation, useNavigate } from 'react-router-dom'
import { type ComponentProps, useContext } from 'react'
import { ReadingIndex } from '../lib/ai/readingIndex'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'
import { headingLinkSearch } from './articleHeadingsContext'

// The button label lives in CSS so heading textContent stays clean for the TOC and knowledge export.
function AnchorButton({ id }: { id: string }) {
  const navigate = useNavigate()
  const path = useLocation().pathname.replace(/\/?$/, '/')
  const index = useContext(ReadingIndex)
  const search = useContext(headingLinkSearch)
  const { state, copy } = useClipboardFeedback()
  const label = state === 'copied' ? '✓ 已复制章节链接' : state === 'failed' ? '复制章节链接失败' : '复制章节链接'
  return <><button type="button" className="heading-anchor" data-copy-state={state} aria-label={label} title={label}
    onClick={() => { void copy(`${window.location.origin}${window.location.pathname}${search}#${id}`) }} />
    {index?.anchors[path]?.includes(id) && <button type="button" className="heading-anchor heading-ask" aria-label="带着这一节问阿橘" title="带着这一节问阿橘"
      onClick={event => {
        const heading = event.currentTarget.parentElement?.textContent
        void navigate('/', { state: { askSection: { path, anchor: id, version: index.version }, heading } })
      }} />}
  </>
}

export function Heading2({ id, children, ...props }: ComponentProps<'h2'>) {
  return <h2 id={id} {...props}>{children}{id && <AnchorButton id={id} />}</h2>
}

export function Heading3({ id, children, ...props }: ComponentProps<'h3'>) {
  return <h3 id={id} {...props}>{children}{id && <AnchorButton id={id} />}</h3>
}
