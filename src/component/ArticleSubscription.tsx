import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { siteMetadata } from '../content/catalog'
import { feedPath } from '../lib/pageRoutes'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'
import { useHydrated } from '../lib/useHydrated'
import s from './ArticleSubscription.module.css'

const address = new URL(feedPath, siteMetadata.url).href

export default function ArticleSubscription({ children, end }: { children: ReactNode; end?: ReactNode }) {
  const ready = useHydrated()
  const [open, setOpen] = useState(false)
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const { state, copy } = useClipboardFeedback()
  const failed = state === 'failed'
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [open, failed])

  return <footer className={s.footer} data-knowledge-exclude="">
    <div className={s.links}>
      {children}
      {ready
        ? <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>RSS 订阅</button>
        : <a href={feedPath}>RSS 订阅</a>}
      {end}
    </div>
    <div className={s.feed} ref={panel} id={id} hidden={!open}>
      <div>把这个地址添加到 RSS 阅读器，就能收到新文章。</div>
      <div className={s.links}>
        <a href={feedPath}>{address}</a>
        <button type="button" onClick={() => void copy(address)} aria-live="polite">
          {state === 'copied' ? '已复制' : '复制地址'}
        </button>
      </div>
      {failed && <span role="status">请手动选择上面的地址复制。</span>}
    </div>
  </footer>
}
