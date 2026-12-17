import { useEffect, useState } from 'react'
import { useModalDialog } from '../../lib/useModalDialog'
import styles from './DebounceDemo.module.css'

const delay = 500

export default function DebounceDemo({ trigger, close }: { trigger: HTMLButtonElement; close: () => void }) {
  const dialog = useModalDialog(trigger)
  const [keyword, setKeyword] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(keyword), delay)
    return () => window.clearTimeout(timer)
  }, [keyword])

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="debounce-title" onCancel={event => {
    event.preventDefault()
    close()
  }}>
    <header className={styles.header}>
      <h2 id="debounce-title">防抖搜索 Demo</h2>
      <button type="button" onClick={close}>关闭</button>
    </header>
    <p>连续输入几个字，停下 {delay} 毫秒后，查询词才会更新。</p>
    <label htmlFor="debounce-keyword">输入关键词</label>
    <input id="debounce-keyword" type="search" value={keyword} maxLength={120}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
        event.preventDefault()
        close()
      }}
      onChange={event => setKeyword(event.currentTarget.value)} />
    <dl className={styles.values}>
      <dt>当前输入</dt><dd>{keyword || '—'}</dd>
      <dt>查询词</dt><dd role="status">{query || '—'}</dd>
    </dl>
  </dialog>
}
