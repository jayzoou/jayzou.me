import { useEffect, useRef, useState } from 'react'
import { Check, Copy, FileCode2 } from 'lucide-react'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'
import styles from './CodeReader.module.css'

type Tokens = [string, string][][]
type Props = {
  file: string; from: number; to: number; load: () => Promise<Tokens>
  full?: boolean; selected?: number; onSelect?: (line: number) => void; compact?: boolean
}

export default function CodeReader({ file, from, to, load, full, selected, onSelect, compact }: Props) {
  const [rows, setRows] = useState<Tokens>()
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const { state, copy } = useClipboardFeedback()
  const viewport = useRef<HTMLPreElement>(null)
  useEffect(() => {
    let live = true
    load().then(lines => { if (live) setRows(lines) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [load, retry])
  useEffect(() => {
    const el = viewport.current
    if (!el || !rows) return
    const row = el.querySelector<HTMLElement>('[data-active=true]')
    el.scrollTop = full && row ? Math.max(0, row.offsetTop - 60) : 0
    el.scrollLeft = 0
  }, [rows, full, from])
  if (failed) return <button onClick={() => { setFailed(false); setRetry(retry + 1) }}>未能加载源码，点此重试</button>
  if (!rows) return <div role="status">正在读取 {file}…</div>
  const visible = full ? rows : rows.slice(from - 1, to)
  const lines = visible.map(row => row.map(([text]) => text).join(''))
  const indent = compact ? Math.min(...lines.filter(line => line.trim()).map(line => line.length - line.trimStart().length)) : 0
  return <div className={styles.editor} data-compact={compact}>
    <div className={styles.file}>
      <FileCode2 size={15} /><span>{file} · {full ? rows.length + ' 行' : 'L' + from + '–' + to}</span>
      <button aria-label="复制当前代码" onClick={() => void copy(lines.join('\n'))}>
        {state === 'copied' ? <Check size={14}/> : <Copy size={14}/>}
        {state === 'copied' ? '已复制' : state === 'failed' ? '复制失败' : '复制'}
      </button>
    </div>
    <pre ref={viewport} aria-label={file}><code>{visible.map((row, i) => {
      const line = i + (full ? 1 : from)
      let skip = indent
      return <span key={line} className={styles.row} data-active={selected === line || (!selected && !!full && line >= from && line <= to)}>
        {onSelect ? <button aria-pressed={selected === line} aria-label={'选择第 ' + line + ' 行'} onClick={() => onSelect(line)}>{line}</button> : <span>{line}</span>}
        <span>{row.map(([text, color], j) => {
          const value = text.slice(skip)
          skip = Math.max(0, skip - text.length)
          return <span key={j} style={{ color }}>{value}</span>
        })}</span>
      </span>
    })}</code></pre>
  </div>
}
