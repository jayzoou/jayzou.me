import { useTrial } from './useTrial'
import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { MDXProvider } from '@mdx-js/react'
import { Link } from 'react-router-dom'
import { Copy, Heart, Link2, List, RotateCcw } from 'lucide-react'
import HandwrittenName from '../HandwrittenName'
import CatFace from '../CatFace'
import { createCounter } from '../../../shared/ai/counter'
import Scene, { type ExampleProps } from './Scene'
import s from './Guide.module.css'

// Keep the MDX compiler's tokens intact. This toolbar only previews the clipboard.
function SamplePre(props: ComponentProps<'pre'>) {
  return <div className="code-block">
    <div className="code-bar">
      <span>JavaScript</span>
      <button className="code-copy" type="button" data-pin="copy" aria-label="预览复制代码">
        <Copy size={14} aria-hidden/>复制
      </button>
    </div>
    <pre {...props} data-pin="highlight" tabIndex={0} aria-label="示例代码，按回车切换高亮"/>
  </div>
}
const components = { pre: SamplePre }
const modes = ['纯文本', 'Shiki 高亮', '看 HTML']
const names = ['阿橘', '芝麻']
function makePair(counts = [0, 0]) {
  return counts.map(start => {
    const count = createCounter()
    return () => start + count()
  })
}

export default function Reading({ topic, choose, children }: ExampleProps & { children: ReactNode }) {
  const sample = useRef<HTMLDivElement>(null)
  const [mode, change] = useTrial('mode', 1)
  const [token, showToken] = useState('')
  const [text, setText] = useState('')
  const [counts, update] = useTrial('counts', [0, 0])
  const [counters, replace] = useState(() => makePair(counts))
  const measure = useRef<HTMLDivElement>(null)
  const [shift, offset] = useState(0)
  const [image, insert] = useTrial('image', false)
  const id = topic.id
  const html = id === 'highlight' && mode === 2
  useLayoutEffect(() => {
    const box = measure.current
    if (!box) return
    const observer = new ResizeObserver(() => {
      const start = box.querySelector('span'), heading = box.querySelector('strong')
      if (start && heading) offset(heading.offsetTop - start.offsetTop - start.offsetHeight)
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [id])
  function code() {
    return sample.current?.querySelector('pre code')
  }
  useLayoutEffect(() => {
    if (id === 'copy') setText(code()?.textContent?.replace(/\n$/, '') ?? '')
  }, [id])
  function select(key: string) {
    if (key === 'highlight' && id === key) change(mode === 1 ? 0 : 1)
    choose(key)
  }
  useLayoutEffect(() => {
    if (html) {
      const tokens = code()?.querySelectorAll('.line > span')
      const name = Array.from(tokens ?? []).find(span => span.textContent?.trim() === 'createCounter')
      showToken(name?.outerHTML ?? '函数名没有单独标色。')
    }
  }, [html])

  const why = id !== 'highlight' ? undefined : html
    ? '这是函数名对应的标签。color 里写着它的颜色，直接来自这页编译好的代码。关掉 JavaScript，高亮也还在。'
    : mode === 0 ? '去掉配色，代码、换行和缩进都还在。切回高亮，看看函数名和数字发生了什么变化。' : undefined
  const controls = id === 'highlight' ? <div className={s.switcher} role="group" aria-label="代码显示方式">
    {modes.map((label, i) => <button type="button" key={label} aria-pressed={mode === i} onClick={() => change(i)}>{label}</button>)}
  </div> : id === 'copy' ? <div className={s.output}>
    <small>仅预览，未写入剪贴板</small><code>{text}</code>
  </div> : id === 'anchors' ? <Link className={s.action} to="/posts/js_core/?mode=read#heading-9">定位到原文这一节 →</Link> : id === 'toc' ? <button type="button" className={s.action} onClick={() => insert(!image)}>
    {image ? '收起插图' : '模拟插图加载'}
  </button> : <button type="button" className={s.action} onClick={() => { replace(makePair()); update([0, 0]) }}>
    <RotateCcw size={15} aria-hidden/>重新计数
  </button>

  const local = id === 'highlight' || id === 'toc' || id === 'components'
  return <Scene topic={topic} choose={select} controls={controls} local={local} why={why} hint="点代码、目录或小猫看实现"
    extra={id === 'components' ? <Link to="?part=vue-lab#lab">试试双框架 →</Link>
      : id === 'anchors' ? null : id === 'toc' ? <Link to="/posts/js_core/?mode=read#heading-9">试用原文目录 →</Link>
      : <Link to="?part=code#lab">逐词看标签 →</Link>}>
    <div className={s.mast}>
      <span className={s.brand}><svg viewBox="0 0 64 64" width="28" height="28" aria-hidden><CatFace/></svg><HandwrittenName animateUnderline={false}/></span>
      <button type="button" className={s.toc} data-pin="toc" aria-pressed={id === 'toc'}
        onClick={() => select(id === 'toc' ? 'highlight' : 'toc')}><List size={17} aria-hidden/>目录</button>
    </div>
    <div className={s.reading}>
      <div className={s.trail}>简明 JavaScript <span>/</span> 闭包</div>
      {id === 'toc' && <div className={s.measure} ref={measure}>
        <span>闭包</span>
        {image && <svg viewBox="0 0 64 64" width="48" height="48" aria-hidden><CatFace hovered/></svg>}
        <strong>两只猫，各自计数</strong>
        <small aria-live="polite">{shift ? '标题下移了 ' + shift + ' px' : '当前章节'}</small>
      </div>}
      {id === 'toc' && <div className={s.local}>{controls}</div>}
      <h2 className={s.heading}>两只猫，各自计数
        <button type="button" data-pin="anchors" aria-pressed={id === 'anchors'} aria-label="查看章节链接" onClick={() => select('anchors')}>
          <Link2 size={17} aria-hidden/></button>
      </h2>
      {id === 'anchors' && <code className={s.anchor}>/posts/js_core/?mode=read<strong>#heading-9</strong></code>}
      <p>给阿橘点个赞，芝麻的数字会跟着变吗？</p>
      <p>创建按钮时把数字归零，点击时只管往上加。</p>
      <div ref={sample} className={s.code} data-view={html ? 'html' : mode === 0 ? 'plain' : 'color'} data-active={id}
        onClick={event => {
          if (!(event.target instanceof Element)) return
          if (event.target.closest('button')) select('copy')
          else if (event.target.closest('pre') && window.getSelection()?.isCollapsed !== false) select('highlight')
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && event.target instanceof HTMLPreElement) select('highlight')
        }}>
        <MDXProvider components={components}>{children}</MDXProvider>
        {html && <button type="button" className={s.html} onClick={() => change(1)}>
          <small>HTML · 第一行节选</small><code>{token}</code>
        </button>}
      </div>
      {id === 'highlight' && <div className={s.local}>{controls}</div>}
      <p>给两只猫各调用一次 <code>createCounter()</code>。</p>
      <div className={s.cats} data-pin="components" data-selected={id === 'components'} role="group" aria-label="两只猫各自计数">
        {names.map((name, i) => <button key={name} type="button" aria-label={'给' + name + '点赞'} onClick={() => {
          const n = counters[i]()
          update(current => current.map((value, j) => j === i ? n : value))
          choose('components')
        }}>
          <svg viewBox="0 0 64 64" width="25" height="25" aria-hidden><CatFace hovered={counts[i] % 2 === 1}/></svg>
          {name}<Heart key={counts[i]} size={15} fill={counts[i] ? 'currentColor' : 'none'} aria-hidden/>
          <b aria-live="polite">{counts[i]}</b>
        </button>)}
      </div>
      {id === 'components' && <div className={s.local}>{controls}</div>}
    </div>
  </Scene>
}
