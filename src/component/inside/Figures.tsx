import { useTrial } from './useTrial'
import { lazy, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { MDXProvider } from '@mdx-js/react'
import { Link } from 'react-router-dom'
import { Maximize2 } from 'lucide-react'
import ArticleTable from '../ArticleTable'
import MediaPreview from '../MediaPreview'
import { useMermaid } from '../../lib/useMermaid'
import Scene, { type ExampleProps } from './Scene'
import { pin, spotPath } from './scenes'
import s from './Guide.module.css'
import x from './Examples.module.css'

const PriceData = lazy(import.meta.glob<{ default: ComponentType }>('./PriceData.mdx')['./PriceData.mdx'])
const inline = { p: ({ children }: { children?: ReactNode }) => <>{children}</>, table: () => null }
const table = { p: () => null, table: ArticleTable }
const graph = 'flowchart LR\n  A[比较价格] --> B[缩小范围]'
const formula = String.raw`\mathrm{mid} = \left\lfloor \frac{\mathrm{left} + \mathrm{right}}{2} \right\rfloor`

export default function Figures(props: ExampleProps) {
  const { topic, choose } = props
  const [tex, showTex] = useTrial('tex', false)
  const [raw, showRaw] = useTrial('diagram', false)
  const container = useRef<HTMLDivElement>(null)
  const diagram = useRef<HTMLSpanElement>(null)
  const status = useMermaid(diagram, graph)
  const [preview, open] = useState<{ src: string; trigger: HTMLButtonElement }>()
  function slide() {
    choose('tables')
    const area = container.current?.querySelector('.table-scroll')
    if (area) area.scrollLeft = area.scrollLeft > 0 ? 0 : area.scrollWidth
  }
  function zoom(trigger: HTMLButtonElement) {
    choose('zoom')
    const svg = diagram.current?.querySelector('svg')
    if (!svg) return
    showRaw(false)
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
    open({ src, trigger })
  }
  return <Scene {...props} hint="点公式和流程图看原稿" extra={<Link to={spotPath('rewind')}>单步看算法 →</Link>}>
    <div className={s.mast}><strong>二分查找</strong><span>算法 / 图解</span></div>
    <div className={x.body}>
      <h2>从中间那件商品看起</h2>
      <p>先找中点，拿它的价格和 100 元比较。</p>
      <button className={x.formula} {...pin('math', props)} onClick={() => { choose('math'); showTex(!tex) }}>
        {tex ? <code>{formula}</code> : <MDXProvider components={inline}><PriceData/></MDXProvider>}
      </button>
      <div ref={container} className={x.table} data-pin="tables" data-selected={topic.id === 'tables'}
        onClick={() => choose('tables')} onFocus={() => choose('tables')}>
        <MDXProvider components={table}><PriceData/></MDXProvider>
      </div>
      <div className={x.diagram}>
        <button {...pin('diagrams', props)} disabled={status === 'loading'} aria-label={raw ? '查看流程图' : '查看流程图原稿'}
          onClick={() => { choose('diagrams'); showRaw(!raw) }}>
          <span ref={diagram} className="mermaid" aria-hidden={raw || status !== 'ready'}>{graph}</span>
          {status === 'loading' ? '正在绘制流程图…' : (raw || status === 'failed') && <code>{graph}</code>}
        </button>
      </div>
      <div className={x.tail}>
        <button type="button" onClick={slide}>切换表格首尾</button>
        <button {...pin('zoom', props)} disabled={status !== 'ready'} onClick={e => zoom(e.currentTarget)}><Maximize2 size={15}/>放大图表</button>
      </div>
    </div>
    {preview && <MediaPreview {...preview} label="比较价格，缩小范围" onClose={() => open(undefined)}/>}
  </Scene>
}
