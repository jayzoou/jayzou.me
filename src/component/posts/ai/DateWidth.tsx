import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import { Choices, Lab } from '../js-core/Reading'
import styles from './DateWidth.module.css'

const dates = {
  '每天开放': ['6 月 3、4、5、6、7、8、9 日', '6 月 3 日至 9 日'],
  '6 日休息': ['6 月 3、4、5、7、8、9 日', '6 月 3 日至 5 日、7 日至 9 日'],
}

type Result = { choice: keyof typeof dates; list: number; ranges: number }
const results = createContext<Result | undefined>(undefined)
const record = createContext<(value: Result) => void>(() => undefined)

export function DateResults({ children }: { children: ReactNode }) {
  const [result, save] = useState<Result>()
  return <record.Provider value={save}><results.Provider value={result}>{children}</results.Provider></record.Provider>
}

export function DateRecall() {
  const result = useContext(results)
  const mode = useContext(lessonMode)
  if (!result || mode === 'read') return null
  return <details className={styles.recall} data-knowledge-exclude="">
    <summary>再看刚才那一天</summary>
    <div>本机测量 · {result.choice} · 可用宽度 200 px</div>
    <div>逐日列出 {result.list.toFixed(1)} px，合并连续日期 {result.ranges.toFixed(1)} px。</div>
  </details>
}

function Line({ label, text, width, setWidth }: {
  label: string; text: string; width?: number; setWidth: (width: number | undefined) => void
}) {
  const sample = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = sample.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || undefined))
    observer.observe(node)
    return () => observer.disconnect()
  }, [setWidth])
  return <div className={styles.line}>
    <div className={styles.caption}>
      <span>{label}</span>
      {width && <span>{width.toFixed(1)} px · {width > 200 ? '放不下' : '放得下'}</span>}
    </div>
    <div className={styles.copy}>
      {text}
      <div className={styles.measure} aria-hidden="true"><span ref={sample}>{text}</span></div>
    </div>
    <div className={styles.track} aria-hidden="true">
      <div style={{ width: width ?? 0 }} />
    </div>
  </div>
}

export default function DateWidth() {
  const [choice, setChoice] = useState<keyof typeof dates>('每天开放')
  const [tried, setTried] = useState(false)
  const [listWidth, setListWidth] = useState<number>()
  const [rangeWidth, setRangeWidth] = useState<number>()
  const save = useContext(record)
  useEffect(() => {
    if (tried && listWidth && rangeWidth) save({ choice, list: listWidth, ranges: rangeWidth })
  }, [tried, choice, listWidth, rangeWidth, save])
  const [list, ranges] = dates[choice]
  return <Lab title="给日期留 200 px，哪种写法放得下？">
    <Choices label="6 月 3–9 日" options={['每天开放', '6 日休息']} value={choice} onChange={value => {
      setChoice(value)
      setTried(true)
    }} />
    <div role="status" aria-atomic="true">
      <Line label="逐日列出" text={list} width={listWidth} setWidth={setListWidth} />
      <Line label="连续的写成一段" text={ranges} width={rangeWidth} setWidth={setRangeWidth} />
    </div>
    <small>按你设备上的字体测量，竖线表示 200 px。</small>
  </Lab>
}
