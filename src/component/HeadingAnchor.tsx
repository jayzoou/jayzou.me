import type { ComponentProps } from 'react'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'

// The button label lives in CSS so heading textContent stays clean for the TOC and knowledge export.
function AnchorButton({ id }: { id: string }) {
  const { state, copy } = useClipboardFeedback()
  const label = state === 'copied' ? '✓ 已复制章节链接' : state === 'failed' ? '复制章节链接失败' : '复制章节链接'
  return <button type="button" className="heading-anchor" data-copy-state={state} aria-label={label} title={label}
    onClick={() => { void copy(`${window.location.origin}${window.location.pathname}#${id}`) }} />
}

export function Heading2({ id, children, ...props }: ComponentProps<'h2'>) {
  return <h2 id={id} {...props}>{children}{id && <AnchorButton id={id} />}</h2>
}

export function Heading3({ id, children, ...props }: ComponentProps<'h3'>) {
  return <h3 id={id} {...props}>{children}{id && <AnchorButton id={id} />}</h3>
}