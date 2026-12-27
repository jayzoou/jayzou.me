import { memo, useContext, useDeferredValue, useLayoutEffect, useMemo, useRef, useState, useTransition, type RefObject } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick } from '../Lab'
import { matches, title } from './search'
import s from './Labs.module.css'

const experiments = {
  priority: { title: '回显和列表何时提交', options: ['一起更新', 'useDeferredValue', 'useTransition', '防抖 250 ms'] },
  reuse: { title: '旧列表又算了一遍吗', options: ['只用 useMemo', 'memo + 新对象', 'memo + 字符串'] },
  slice: { title: '定时器读到了哪一版', options: ['分给各行', '集中在父组件'] },
} as const
type Experiment = keyof typeof experiments
type Mode = typeof experiments[Experiment]['options'][number]

// Only a non-empty search runs this simulated per-row cost. Bound the loop
// even when the browser coarsens the clock for privacy.
function simulateRow() {
  const end = performance.now() + 1
  for (let i = 0; i < 100_000 && performance.now() < end; i++) { /* simulated work */ }
}

function Row({ id, grouped }: { id: number; grouped: boolean }) {
  if (!grouped) simulateRow()
  return <div>{title(id)}</div>
}

type Sample = { ids?: number[]; work: string }

function Results({ filter, grouped, sample }: {
  filter: string | { query: string }; grouped: boolean; sample: RefObject<Sample>
}) {
  const query = typeof filter === 'string' ? filter : filter.query
  const ids = useMemo(() => matches(query), [query])
  const rows = ids.slice(0, 80)
  if (grouped) rows.forEach(simulateRow)
  useLayoutEffect(() => {
    sample.current = { ids, work: ids === sample.current.ids ? '复用数组' : '重新筛选' }
  })
  return <div>
    <div className={s.caption}>列表 <b>{query || '空'}</b> · {ids.length} 条{ids.length > 80 && '，只列前 80 条'}</div>
    <div className={s.preview} tabIndex={rows.length ? 0 : undefined} role="region" aria-label="搜索结果">
      {rows.length ? rows.map(id => <Row key={id} id={id} grouped={grouped} />)
        : <small>{query ? '没有匹配的标题' : '输入 r，找出以 r 开头的笔记'}</small>}
    </div>
  </div>
}

const CachedResults = memo(Results)

// This empty DOM subtree belongs to the recorder. Logging a commit must
// not itself enqueue a React update in the tree being measured.
function record(log: HTMLDivElement | null, cells: string[]) {
  if (!log) return
  const row = document.createElement('div')
  row.className = s.entry
  for (const cell of cells) {
    const value = document.createElement('span')
    value.textContent = cell || '空'
    row.append(value)
  }
  log.append(row)
  if (log.childElementCount > 5) log.firstElementChild?.remove()
}

function SearchBox({ mode, clear }: { mode: Mode; clear: () => void }) {
  const [text, setText] = useState('')
  const [target, setTarget] = useState('')
  const [, startTransition] = useTransition()
  const debounce = mode === '防抖 250 ms'
  const transition = mode === 'useTransition'
  const direct = mode === '一起更新'
  const probe = mode === '分给各行' || mode === '集中在父组件'
  const deferred = useDeferredValue(direct || transition || debounce ? '' : text)
  const query = direct ? text : transition || debounce ? target : deferred
  const View = mode === '只用 useMemo' ? Results : CachedResults
  const sample = useRef<Sample>({ work: '' })
  const log = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLDivElement>(null)
  const start = useRef<number | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useLayoutEffect(() => () => window.clearTimeout(timer.current), [])
  useLayoutEffect(() => {
    if (start.current === null) return
    const ms = performance.now() - start.current
    record(log.current, [ms.toFixed(1), text, query, probe ? '提交' : sample.current.work])
    sample.current.work = '跳过列表'
  }, [text, query, probe])

  function input(next: string) {
    start.current = performance.now()
    sample.current.work = '跳过列表'
    setText(next)
    window.clearTimeout(timer.current)
    if (transition) startTransition(() => setTarget(next))
    if (debounce) timer.current = window.setTimeout(() => setTarget(next), 250)
    if (probe) timer.current = window.setTimeout(() => {
      const node = current.current
      if (!node || start.current === null) return
      record(log.current, [(performance.now() - start.current).toFixed(1),
        node.dataset.text ?? '', node.dataset.query ?? '', '定时器'])
    }, 20)
  }

  return <>
    <label className="br-search">搜索
      <input autoCapitalize="off" autoComplete="off" spellCheck={false} maxLength={12}
        value={text} placeholder="试试 r、re、rea" onChange={e => input(e.currentTarget.value)} />
    </label>
    <div className="br-row">
      {['r', 're'].map(word => <button key={word} disabled={text === word} onClick={() => input(word)}>填入 {word}</button>)}
      <button onClick={clear}>清空</button>
    </div>
    <div ref={current} data-text={text} data-query={query} aria-busy={query !== text}>
      <div className={s.caption}>回显 <b>{text || '空'}</b> · {query === text ? '已同步' : '更新中，保留旧列表'}</div>
      <View filter={mode === 'memo + 新对象' ? { query } : query}
        grouped={mode === '集中在父组件'} sample={sample} />
    </div>
    <div className={s.log}>
      <div className={s.entry}><span>用时 ms</span><span>回显</span><span>列表</span><span>{probe ? '记录来源' : '列表工作'}</span></div>
      <div ref={log} role="log" aria-label="本机记录" />
    </div>
    <small>从每次输入或填入时重新计时，保留最近 5 条，最新在下。每行模拟约 1 ms 的计算。</small>
  </>
}

export function InputLab({ experiment }: { experiment: Experiment }) {
  const config = experiments[experiment]
  const [mode, select] = useState<Mode>(config.options[0])
  const [round, reset] = useState(0)
  if (useContext(lessonMode) === 'read') return null
  return <Lab title={config.title} kind="本机 React · 模拟行开销">
    <Pick<Mode> label={config.title} options={config.options} value={mode} onPick={select} />
    <SearchBox key={mode + round} mode={mode} clear={() => reset(n => n + 1)} />
  </Lab>
}
