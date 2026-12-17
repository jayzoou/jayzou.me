import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Apple, Check, Coffee, Croissant, Milk, Pause, Play, RotateCcw, StepForward } from 'lucide-react'
import { lessonMode } from '../event-loop/lessonMode'
import { Lab, Pick } from './Kit'

const products = [
  { id: 1, name: '咖啡', icon: Coffee, ink: '#f3ba87' },
  { id: 2, name: '牛奶', icon: Milk, ink: '#a2d5fa' },
  { id: 3, name: '面包', icon: Croissant, ink: '#f8d77a' },
  { id: 4, name: '苹果', icon: Apple, ink: '#fc978d' },
]
const presets = ['每件一次', '全买第一件', '全部缺货', '苹果畅销'] as const
type Batch = typeof presets[number]
type Sheet = { batch: Batch; moved: boolean }
const start: Sheet = { batch: '每件一次', moved: false }
const Orders = createContext<{ sheet: Sheet; update: (sheet: Sheet) => void } | null>(null)
function useOrders() {
  const orders = useContext(Orders)
  if (!orders) throw new Error('Missing OrderSheet')
  return orders
}

export function OrderSheet({ children }: { children: ReactNode }) {
  const [sheet, update] = useState(start)
  return <Orders.Provider value={{ sheet, update }}>{children}</Orders.Provider>
}

function trace({ batch, moved }: Sheet) {
  const stock = moved ? [products[3], ...products.slice(0, 3)] : products
  const ids = batch === '每件一次' ? [1, 2, 3, 4] : batch === '苹果畅销' ? [4, 4, 4, 1]
    : Array<number>(4).fill(batch === '全部缺货' ? 5 : stock[0].id)
  let total = 0
  const rows = ids.map(id => {
    const offset = total
    const hit = stock.find(item => {
      total++
      return item.id === id
    })
    return { id, hit, offset, length: total - offset }
  })
  return { stock, rows, total }
}
type Trace = ReturnType<typeof trace>

function Matrix({ data: { stock, rows }, step, focus, select }: {
  data: Trace; step: number; focus?: number; select?: (row: number) => void
}) {
  return <div className="al-matrix">
    <div className="al-grid al-stock">
      <span>要找</span>
      {stock.map(({ id, name, icon: Icon, ink }) => <span key={id}>
        <Icon aria-hidden size={24} color={ink} strokeWidth={1.8} fill={ink + '24'} />
        {name}<small>0{id}</small>
      </span>)}
      <span>结果</span>
    </div>
    {rows.map(({ id, hit, offset, length }, i) => {
      const n = Math.max(0, Math.min(length, step - offset))
      const result = n === length ? hit?.name ?? '缺货' : '？'
      const cells = <>
        <span>0{id}</span>
        {stock.map((item, col) => {
          const mark = col >= n ? 'idle' : item.id === id ? 'hit' : 'miss'
          return <span key={item.id} data-mark={mark} data-now={focus === i && n === col + 1}>
            {mark === 'hit' ? <Check aria-hidden size={19} /> : mark === 'idle' ? '·' : '●'}
          </span>
        })}
        <span data-result={n === length && (hit ? 'hit' : 'miss')}>{result}</span>
      </>
      const label = '第 ' + (i + 1) + ' 条订单，找 0' + id + '，比较 ' + n + ' 次，' + result
      return select
        ? <button className="al-grid" key={i} aria-label={label} aria-pressed={focus === i} onClick={() => select(i)}>{cells}</button>
        : <div className="al-grid" key={i} role="img" aria-label={label}>{cells}</div>
    })}
  </div>
}

const initial = trace(start)
export function CountSteps({ children }: { children: ReactNode }) {
  const [step, seek] = useState(0)
  const [playing, play] = useState(false)
  const [focus, select] = useState<number>()
  const mode = useContext(lessonMode)
  const done = step === initial.total
  const current = initial.rows.findIndex(row => step <= row.offset + row.length)
  const row = initial.rows[focus ?? current]
  const seen = initial.stock[step - row.offset - 1]
  useEffect(() => {
    if (!playing || done || mode === 'read') return
    const timer = window.setTimeout(() => {
      seek(step + 1)
      if (step + 1 === initial.total) play(false)
    }, 190)
    return () => clearTimeout(timer)
  }, [step, done, playing, mode])
  function jump(position: number, index?: number) {
    select(index)
    play(false)
    seek(position)
  }
  function run(button: HTMLButtonElement) {
    if (!step) button.closest('section')?.scrollIntoView({ block: 'nearest' })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return jump(initial.total)
    select(undefined)
    if (done) seek(0)
    play(!playing)
  }
  return <>
    <Lab title="逐次比较">
      <div className="al-opening">
        <div className="al-caption">给四条订单补上商品名<span>{step ? '● 比过 · ✓ 找到' : '一格 = 一次比较'}</span></div>
        <Matrix data={initial} step={step} focus={focus ?? (step && !done ? current : undefined)}
          select={i => jump(initial.total, focus === i ? undefined : i)} />
        <div className="al-actions">
          <button className="al-primary" onClick={event => run(event.currentTarget)}>
            {playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
            {playing ? '暂停' : done ? '重播' : step ? '继续查找' : '开始查找'}
          </button>
          <button disabled={done} onClick={() => jump(step + 1)}><StepForward size={16} />比较一次</button>
          <button aria-label="从头开始" onClick={() => jump(0)}><RotateCcw size={16} /></button>
        </div>
      </div>
      <div className="al-reading" role="status">
        <strong>map 回调 {step ? current + 1 : 0} 次，编号比较 <b>{step}</b> 次</strong>
        {focus !== undefined ? '找 0' + row.id + '，从 01 一直比到 0' + row.id + '，共 ' + row.length + ' 次。'
          : done ? '1 + 2 + 3 + 4 = 10。点一行，回看这一单。'
          : seen ? '找 0' + row.id + '，看到 0' + seen.id + '，' + (seen.id === row.id ? '找到了！' : '继续往右找。')
          : '每次从最左边找，找到就停。'}
      </div>
    </Lab>
    <div className="al-code" data-active={mode === 'interactive' && step > 0}>{children}</div>
  </>
}

export function Variants() {
  const { sheet, update } = useOrders()
  const data = trace(sheet)
  const canMove = sheet.batch === '苹果畅销' || sheet.batch === '每件一次'
  return <Lab title="换一批订单">
    <Pick label="订单内容" options={presets} value={sheet.batch} change={batch => update({ batch, moved: false })} />
    <Matrix data={data} step={data.total} />
    <div className="al-reading" role="status">
      <strong>{data.rows.map(r => r.length).join(' + ')} = <b>{data.total}</b> 次</strong>
      {sheet.batch === '每件一次' ? '四个位置各找一次，调换商品顺序，总数会变吗？'
        : sheet.batch === '苹果畅销' ? (sheet.moved ? '三次都在第一格找到苹果，少比了 8 次。' : '前三单都要找到最后一格。')
        : sheet.batch === '全部缺货' ? '没有 05 号，必须看完一整行才能确定。' : '每次都在第一格找到咖啡。'}
    </div>
    {canMove && <div className="al-actions"><button onClick={() => update({ ...sheet, moved: !sheet.moved })}>
      {sheet.moved ? '恢复商品顺序' : '把苹果移到第一位'}
    </button></div>}
  </Lab>
}

export function Indexing({ children }: { children: ReactNode }) {
  const { sheet } = useOrders()
  const data = trace(sheet)
  const { rows, stock, total } = data
  const [stage, set] = useState(0)
  const mode = useContext(lessonMode)
  const index = new Map(stock.map(p => [p.id, p.name]))
  return <>
    <Lab title="给商品建索引">
      <div className="al-caption">{sheet.batch}<a href="#heading-30">换一批订单 ↗</a></div>
      <div className="al-switch">
        <div style={{ visibility: stage === 0 ? 'visible' : 'hidden' }}><Matrix data={data} step={total} /></div>
        {stage > 0 && <div className="al-index" key={stage}>
          <div><span>{stage === 1 ? '读商品表' : '读订单'}</span><span>{stage === 1 ? '写入 Map' : '按编号取名字'}</span></div>
          {(stage === 1 ? stock : rows).map(({ id }, i) => <div key={i} style={{ animationDelay: i * 120 + 'ms' }}>
            <span>{stage === 1 ? stock[i].name : '第 ' + (i + 1) + ' 单'}&emsp;0{id}</span><i />
            <b>{stage === 1 ? '0' + id + ' → ' + index.get(id) : index.get(id) ?? '缺货'}</b>
          </div>)}
        </div>}
      </div>
      <div className="al-actions">
        <button className="al-primary" onClick={() => set((stage + 1) % 3)}>{['建立索引', '重新查询', '回到逐条查找'][stage]}</button>
      </div>
      <div className="al-reading" role="status">
        {stage === 0 ? '逐条找，比较 ' + total + ' 次。能把看过的名字记下来吗？'
          : stage === 1 ? '写入 4 次，额外存 4 项。这一步只做一次。' : '写入 4 次，查询 4 次。四条订单的结果和原来一样。'}
      </div>
    </Lab>
    <div className="al-code" data-index={stage} data-active={mode === 'interactive'}>{children}</div>
  </>
}
