import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Code2, AudioLines, Boxes, Cpu } from 'lucide-react'
import { MDXProvider } from '@mdx-js/react'
import CodeBlock from '../CodeBlock'
import { labs, type Lab } from './inventory'
import Reply from './Reply'
import s from './Inside.module.css'

const Training = lazy(() => import('./Training'))
const icons = [Code2, AudioLines, Boxes, Cpu]
type Props = { children: ReactNode; lab: Lab; mark: (name: string) => void; paused: boolean }

export default function Experiments({ lab, mark, paused, children }: Props) {
  return <div className={s.page} data-paused={paused}><section className={s.lab} id="lab" aria-label="动手实验">
    <div className={s.kicker}><i/> LAB <span/> 动手实验</div>
    <div className={s.cartridges}>
      {(Object.keys(labs) as Lab[]).map((key, i) => {
        const Icon = icons[i]
        return <Link key={key} to={'?part=' + key} state={{ inPlace: true }} preventScrollReset aria-current={key === lab || undefined}>
          <Icon size={19} aria-hidden/>{labs[key]}</Link>
      })}
    </div>
    <div key={lab} className={s.experiment} onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest('button,input')) mark(labs[lab])
    }}>
      {lab === 'code' && <Highlight>{children}</Highlight>}
      {lab === 'stream' && <Reply paused={paused}/>}
      {lab === 'vue-lab' && <Framework/>}
      {lab === 'worker' && <Suspense fallback={<p role="status">正在准备猫门实验…</p>}><Training/></Suspense>}
    </div>
  </section></div>
}

function Highlight({ children }: { children: ReactNode }) {
  const sample = useRef<HTMLDivElement>(null)
  const [view, show] = useState(1)
  const [word, select] = useState('function')
  const [html, read] = useState('')
  useEffect(() => {
    if (view !== 2) return
    const tokens = sample.current?.querySelectorAll('pre .line > span')
    const match = Array.from(tokens ?? []).find(token => token.textContent?.trim() === word)
    read(match?.outerHTML ?? '该片段没有单独标色。')
  }, [view, word])
  return <>
    <div>
      <h2>代码的颜色从哪来？</h2>
      <p>这段代码出自《简明 JavaScript》。构建时，MDX 插件把它交给 Shiki，Vesper 主题决定每个词的颜色。试试关掉配色，再看看写进网页的标签。</p>
      <p>点复制，CodeBlock 会提取纯文本。缩进会保留，颜色和工具栏会被去掉。阿橘回答里的代码也用这个按钮，动态 Markdown 不经过这次预编译。</p>
      <div className={s.links}><Link to="?part=code&item=highlight#parts">查看实现 ↘</Link><Link to="/posts/frontend/react-for-vue/#heading-1">到教程里动手写 <ArrowRight size={14}/></Link></div>
    </div>
    <div className={s.console} ref={sample} data-plain={view === 0}>
      <div className={s.options}>{['纯文本', 'Shiki 高亮', 'HTML 标签'].map((label, i) =>
        <button type="button" key={label} aria-pressed={i === view} onClick={() => show(i)}>{label}</button>)}</div>
      <MDXProvider components={{ pre: CodeBlock }}>{children}</MDXProvider>
      {view === 2 ? <>
        <div className={s.options}>{['function', 'let', '0', 'return'].map(token =>
          <button type="button" key={token} aria-pressed={word === token} onClick={() => select(token)}>{token}</button>)}</div>
        <code className={s.output}>{html}</code>
      </> : <small>MDX → @shikijs/rehype → 静态 HTML</small>}
    </div>
  </>
}

function Framework() {
  const [count, update] = useState(0)
  const [inserted, mount] = useState(false)
  const [status, change] = useState('尚未挂载')
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = host.current
    if (!container || !inserted) return
    let active = true
    let dispose: (() => void) | undefined
    void import('vue').then(({ createApp, ref, h }) => {
      if (!active) return
      const app = createApp({
        setup() {
          const likes = ref(0)
          return () => h('button', { type: 'button', onClick: () => { likes.value++ } }, 'Vue + ' + likes.value)
        },
      })
      app.mount(container)
      change('Vue 已挂载')
      dispose = () => app.unmount()
    }).catch(() => { if (active) change('加载失败，拔下后可重试') })
    return () => { active = false; dispose?.() }
  }, [inserted])
  return <>
    <div><h2>让 Vue 住进 React</h2>
      <p>先按几次 React，再插入 Vue。Vue 3 的 createApp 只接管右边那个插槽。两个按钮都在运行，各自管理数字。</p>
      <p>给 Vue 加几个赞再拔下它。unmount 会销毁这个实例。再插入时，哪边的数字还在？</p>
      <div className={s.links}><Link to="?part=vue-lab&item=vue#parts">查看实现 ↘</Link><Link to="/posts/vue/#heading-8">看 Vue 的点击回放 →</Link></div>
    </div>
    <div className={s.console}>
      <small role="status">React 19 / {status}</small>
      <div className={s.slots}>
        <button type="button" onClick={() => update(count + 1)}>React + {count}</button>
        <div ref={host}/>
      </div>
      <button type="button" className={s.fire} onClick={() => {
        change(inserted ? '已卸载' : '正在载入 Vue…')
        mount(!inserted)
      }}>{inserted ? '拔下 Vue' : '插入 Vue'}</button>
    </div>
  </>
}
