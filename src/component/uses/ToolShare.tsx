import { Check, Link2 } from 'lucide-react'
import { useState } from 'react'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'
import styles from './Uses.module.css'

export default function ToolShare({ name, path }: { name: string; path: string }) {
  const { state, copy } = useClipboardFeedback()
  const [link, setLink] = useState('')
  function share() {
    const url = new URL(path, window.location.origin).href
    setLink(url)
    void copy(url)
  }

  return <>
    <button type="button" className={styles.share} onClick={share} aria-label={`复制${name}的分享链接`}>
      {state === 'copied' ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
      <span aria-live="polite">{state === 'copied' ? '已复制' : '复制链接'}</span>
    </button>
    {state === 'failed' && <label className={styles.manual}>
      <span role="status">无法自动复制，请手动复制链接</span>
      <input readOnly value={link} aria-label="工具分享链接" onFocus={event => event.currentTarget.select()}
        onClick={event => event.currentTarget.select()} />
    </label>}
  </>
}
