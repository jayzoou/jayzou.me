import { useState, type ComponentProps, type ReactNode } from 'react'
import { MDXProvider } from '@mdx-js/react'
import { ArrowRight, Heart, Link2 } from 'lucide-react'
import CatFace from '../CatFace'
import { lookAt } from '../../lib/catMotion'
import { createCounter } from '../posts/js-core/counter'
import { useTrial } from './useTrial'
import type { Tech } from './techMap'
import { EditManuscript } from './Manuscript'
import { htmlFor, type Manuscript } from './manuscriptData'
import counterSource from '../posts/js-core/counter.ts?raw'
import s from './Panorama.module.css'

const counter = counterSource.trim().replace(/^export /, '')
const code = { pre: (props: ComponentProps<'pre'>) => <pre {...props}/> }

function Likes({ waiting }: { waiting: boolean }) {
  const [counts, update] = useTrial('likes', [0, 0])
  const [counters] = useState(() => counts.map(start => {
    const count = createCounter()
    return () => start + count()
  }))
  const [tried, warn] = useTrial('sample:tried', false)
  return <>
    <div className={s.likes} data-waiting={waiting && !tried || undefined}>
      {['阿橘', '芝麻'].map((name, i) => {
        const value = waiting ? 0 : counts[i]
        return <button type="button" key={name} aria-label={'给' + name + '点赞'} onClick={() => {
          if (waiting) return warn(true)
          const next = counters[i]()
          update(prev => prev.map((n, j) => i === j ? next : n))
        }}>
          <svg viewBox="0 0 64 64" aria-hidden><CatFace hovered={value % 2 === 1}/></svg>
          {name}<Heart size={15} fill={value ? 'currentColor' : 'none'}/><b aria-live="polite">{value}</b>
        </button>
      })}
    </div>
    {waiting && <small role="status">{tried ? '赞数没变，下一步让 React 接管。' : '静态 HTML · 点一下试试'}</small>}
  </>
}

function Requests({ title }: { title: string }) {
  const [early, setEarly] = useTrial('sample:preload', true)
  return <>
    <strong>{title} <small>· 时序示意</small></strong>
    <div className={s.requests} data-early={early}>
      {['HTML', '站点入口', '本页模块'].map(label => <span key={label}>{label}<i/></span>)}
    </div>
    <small role="status">{early ? '正文可读 · 脚本与入口并行下载' : '正文可读 · 等入口加载后再取脚本'}</small>
    <button className={s.switch} aria-pressed={early} onClick={() => setEarly(!early)}>{early ? '关闭' : '开启'}预加载</button>
  </>
}

function Gaze() {
  const [position, move] = useState(75)
  const pose = lookAt(32 + (position - 50) * 3, 48)
  return <label className={s.gaze}>
    <svg viewBox="0 0 64 64" aria-hidden style={{ transform: 'rotate(' + pose.rotDeg + 'deg)' }}><CatFace pose={pose}/></svg>
    <input type="range" aria-label="注视点" value={position} onChange={e => move(Number(e.target.value))}/>
    <small>左右拖动，移动阿橘的注视点</small>
  </label>
}

function BuildSample({ id }: { id: 'ci' | 'compiler' | 'lazy' | 'filters' }) {
  const [changed, change] = useTrial(`sample:${id}:output`, false)
  const [heading, first, last, action, undo] = {
    ci: ['GitHub Actions · 打包示意', '检查代码、内容和页面预算', 'site-….tar.gz\napi-….tar.gz', '查看发布包', '回到检查'],
    compiler: ['文章里的 TSX · 编译示意', 'const n: number = 2\n<p>{n + 1}</p>', 'iframe 里的结果\n3', '看运行结果', '看 TSX'],
    lazy: ['按需加载 · 示意', '站点入口 + 首页模块', '阅读布局 + 文章模块', '打开文章', '回到首页'],
    filters: ['文章索引 · 筛选示意', '/posts/', '/posts/?q=JavaScript', '筛选 JavaScript', '清除筛选'],
  }[id]
  return <>
    <strong>{heading}</strong>
    <code className={s.sample}>{changed ? last : first}</code>
    <button className={s.switch} onClick={() => change(!changed)}>{changed ? undo : action}<ArrowRight size={14}/></button>
  </>
}

type Props = {
  id: Tech['id']; waiting?: boolean; children: ReactNode
  draft: Manuscript; save: (value: Manuscript) => void
}
export default function ArticlePreview({ id, waiting = false, children, draft, save }: Props) {
  const { title, body } = draft
  const [alternate, toggle] = useTrial(`sample:${id}`, false)
  const rendered = <>
    <div className={s.copy}><strong>{title}</strong><p>{body}</p></div>
    <div className={s.code} data-plain={id === 'highlight' && alternate}><MDXProvider components={code}>{children}</MDXProvider></div>
  </>
  if (waiting || id === 'react') return <>
    {rendered}
    <Likes waiting={waiting}/>
  </>
  if (id === 'assets') return <Requests title={title}/>
  if (id === 'cat') return <Gaze/>
  if (id === 'compiler' || id === 'lazy' || id === 'ci' || id === 'filters') return <BuildSample id={id}/>
  if (id === 'anchors') return <>
    <strong>{title}</strong>
    <code className={s.sample}>/posts/js_core/{alternate && <em>#heading-9</em>}</code>
    <button className={s.switch} onClick={() => toggle(!alternate)}><Link2 size={15}/>{alternate ? '只链接到文章' : '链接到这一节'}</button>
  </>
  if (id === 'tables') return <>
    <strong>{title}</strong>
    {alternate ? <code className={s.sample}>{'| 名字 | 点赞 |\n| --- | --- |\n| 阿橘 | 2 |\n| 芝麻 | 1 |'}</code>
      : <table className={s.data}><thead><tr><th>名字</th><th>点赞</th></tr></thead>
        <tbody><tr><td>阿橘</td><td>2</td></tr><tr><td>芝麻</td><td>1</td></tr></tbody></table>}
    <button className={s.switch} onClick={() => toggle(!alternate)}>{alternate ? '预览表格' : '查看 Markdown'}</button>
  </>

  const source = id === 'components'
  const color = id === 'highlight'
  const raw = !color && source !== alternate
  const action = color ? alternate ? '开启高亮' : '关闭高亮' : raw ? '预览网页' : source ? '查看原稿' : '查看 HTML'
  return <>
    {raw ? <>
      <div className={s.editorBar}>
        <strong>{source ? 'Index.mdx' : 'index.html'}</strong>
        {source ? <EditManuscript draft={draft} save={save}/> : <small>简化节选</small>}
      </div>
      <code className={s.sample}>{source
        ? <><em>### {title}</em>{'\n' + body + '\n```js\n' + counter + '\n```\n<Counters />'}</>
        : htmlFor(draft)}</code>
    </> : rendered}
    <div className={s.compare}>
      <button className={s.switch} aria-pressed={color ? !alternate : undefined} onClick={() => toggle(!alternate)}>{action}</button>
      {!raw && <small>阿橘 ♡ 0 · 芝麻 ♡ 0</small>}
    </div>
  </>
}
