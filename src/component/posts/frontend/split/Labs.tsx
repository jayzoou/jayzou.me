import { useContext, useEffect, useRef, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick, Slider } from '../Lab'
import { Results } from '../../js-core/Reading'
import s from './Labs.module.css'

type Receipts = typeof import('./receipts')
type FileList = readonly (readonly [string, number])[]
const bytes = (n: number) => n.toLocaleString('en-US') + ' B'
const total = (items: FileList) => items.reduce((sum, [, amount]) => sum + amount, 0)
const steps = ['刚打开文章', '再打开点拨'] as const
const versions = ['拆分前', '拆分后'] as const

function Audit({ source }: { source: Receipts }) {
  const [step, choose] = useState<typeof steps[number]>('刚打开文章')
  const [version, change] = useState<typeof versions[number]>('拆分前')
  const clicked = step === '再打开点拨'
  const bill = (v: Receipts['before'] | Receipts['after']) => total(v.sent) + (clicked ? total(v.onOpen) : 0)
  const before = bill(source.before)
  const after = bill(source.after)
  const files = version === '拆分前' ? source.before : source.after
  const list = clicked ? files.onOpen : files.sent
  const schema = list.find(([path]) => path.includes('/schemas-'))
  return <>
    <Pick label="累计到哪一步" value={step} options={steps} onPick={choose} />
    <Results rows={[[versions[0] + '累计', bytes(before)], [versions[1] + '累计', bytes(after)], ['累计少传', bytes(before - after)]]} />
    <Pick label="逐笔核对" value={version} options={versions} onPick={change} />
    <div role="status">这一步新增 {list.length} 个请求，{bytes(total(list))}。<br />
      <b>{schema ? '包含 schemas，' + bytes(schema[1]) : '这一步没有请求 schemas'}</b>
    </div>
    <details className={s.files}>
      <summary>查看这一步的 {list.length} 条记录</summary>
      <div tabIndex={0} role="region" aria-label="响应体清单">
        {list.map(([path, size]) => <div key={path} data-schema={path.includes('/schemas-')}>
          <span>{path}</span><span>{bytes(size)}</span>
        </div>)}
      </div>
    </details>
  </>
}

function Receipt() {
  const [source, setSource] = useState<Receipts>()
  const [measurements, setMeasurements] = useState<string[]>([])
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle')
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  async function load() {
    const initial = performance.getEntriesByType('resource').length
    const then = performance.now()
    setState('busy')
    try {
      const module = await import('./receipts')
      if (!active.current) return
      const elapsed = performance.now() - then
      const entries = performance.getEntriesByType('resource').slice(initial).filter(e => e.name === module.url)
      const file = entries.at(-1)
      const detail = typeof PerformanceResourceTiming !== 'undefined' && file instanceof PerformanceResourceTiming
        ? '响应体 ' + bytes(file.encodedBodySize) + '，传输 ' + bytes(file.transferSize)
        : '没观察到新的模块资源记录'
      const note = (source ? '再次' : '首次') + '导入 ' + elapsed.toFixed(1) + ' ms，' + detail
      setSource(module)
      setMeasurements(old => [old[0] ?? note, ...(old.length ? [note] : [])])
      setState('idle')
    } catch {
      if (active.current) setState('error')
    }
  }
  return <>
    <div className="br-row"><button className="br-action" disabled={state === 'busy'} onClick={load}>
      {state === 'busy' ? '正在导入…' : source ? '再次导入同一模块' : '导入请求清单'}
    </button></div>
    {state === 'error' && <div role="alert">清单加载失败。请检查网络或重新打开文章。</div>}
    <div aria-live="polite">{measurements.map((note, i) => <small key={i}>{note}</small>)}</div>
    {source && <div className={s.audit}>
      <strong>历史实测 · 简明 JavaScript · gzip 响应体</strong>
      <Audit source={source} />
    </div>}
  </>
}

export function ReceiptLab() {
  if (useContext(lessonMode) === 'read') return null
  return <Lab title="清单本身也是按需加载的" kind="本机 import()"><Receipt /></Lab>
}

export function BudgetLab() {
  const [readers, setReaders] = useState(20)
  if (useContext(lessonMode) === 'read') return null
  return <Lab title="一百次独立冷访" kind="按旧记录推算">
    <div className={s.budget}>
      <Slider label="打开点拨" min={0} max={100} value={readers} change={setReaders} unit=" 人" />
      <Results rows={[
        ['首次共少传', bytes(27667 * 100)],
        ['点开后共多传', bytes(readers * 27628)],
        ['平均每次访问少传', bytes((27667 * 100 - readers * 27628) / 100)],
      ]} />
      <small>每人只访问一次，{readers} 人打开点拨。没有别的页面提前加载依赖。</small>
    </div>
  </Lab>
}
