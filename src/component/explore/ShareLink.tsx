import { useEffect, useRef, useState } from 'react'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'
import { shareUrl, type Snapshot } from '../../lib/explore/share'
import styles from './Explore.module.css'

export default function ShareLink({ data, label = '分享实验' }: { data: Snapshot; label?: string }) {
  const { state, copy } = useClipboardFeedback()
  const [link, setLink] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (link) field.current?.scrollIntoView({ block: 'nearest' })
  }, [link])
  function share() {
    try {
      const url = shareUrl(data, new URL(window.location.href))
      setLink(url)
      void copy(url)
    } catch { setLink('') }
  }
  return <div className={styles.share}>
    <div className={styles.row}>
      <button type="button" onClick={share}>{label}</button>
      <small aria-live="polite">{link === '' ? '无法生成链接，请检查实验状态。' :
        link && state === 'copied' ? '已复制分享链接' : link && state === 'failed' ? '请手动复制下方链接' :
        link ? '调整后请重新分享' : data.kind === 'guide' ? '只分享路线和站点' : data.kind === 'rag' && data.ranking ? '含候选文章和评分，不含提问' :
        data.kind === 'feature' && data.steps ? '含实验参数和后续路线' : '复制当前状态，不含对话'}</small>
    </div>
    {link && <div className={styles.row}>
      <input ref={field} aria-label="分享链接" readOnly value={link} onFocus={event => event.currentTarget.select()}
        onClick={event => event.currentTarget.select()} />
      <button type="button" onClick={() => setLink(undefined)}>收起链接</button>
    </div>}
  </div>
}
