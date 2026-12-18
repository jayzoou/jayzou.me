import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Braces, Crosshair, FileCode2, FilePenLine, Monitor, RotateCcw } from 'lucide-react'
import type { Shared } from '../../lib/explore/share'
import type { ArticleReport } from '../../lib/explore/articleReport'
import type { articleReading } from '../../lib/explore/articleReading'
import type { articleFiles } from '../../../shared/explore/site'
import styles from './Explore.module.css'
import ui from './ArticleJourney.module.css'

type Reading = ReturnType<typeof articleReading.snapshot>
type Seed = Shared<'article'>
type Stage = NonNullable<Seed['stage']>
type File = keyof typeof articleFiles
const stages = [
  { id: 'source', icon: FilePenLine, label: '原稿', file: '编译记录' },
  { id: 'build', icon: Braces, label: '编译', file: '标题锚点' },
  { id: 'html', icon: FileCode2, label: '静态页', file: '静态渲染' },
  { id: 'live', icon: Monitor, label: '浏览器', file: '目录生成' },
] as const
const size = (bytes: number) => (bytes / 1024).toFixed(1) + ' KiB'

type Props = {
  report: ArticleReport; reading: Reading; active: boolean; stage: Stage
  focus?: string; pin: (id?: string) => void; move: (stage: Stage) => void
  open: (lab: Seed['lab']) => void; source: (file: File) => void; onFocus: () => void
}

function useHeading(id: string, reading: Reading, active: boolean, pin: Props['pin']) {
  const [live, set] = useState<{ title: string; tag: string; size: string; font: string; via: string }>()
  const element = useRef<HTMLElement | null>(null)
  const headings = reading?.headings
  useLayoutEffect(() => {
    if (!active) return
    const main = document.querySelector('main')
    const target = id ? document.getElementById(id) : main?.querySelector('h1')
    if (!main || !target || !main.contains(target) || !target.matches('h1,h2,h3') || target.closest('[hidden]')) {
      set(undefined)
      return
    }
    element.current = target
    const routeChange = main.dataset.entering === 'true'
    const staticEntry = !import.meta.env.DEV && document.querySelector('[data-server-rendered=true]')
    const via = routeChange ? '站内切换' : staticEntry ? '静态页接管' : '客户端渲染'
    function measure(node: HTMLElement) {
      const box = node.getBoundingClientRect()
      set({
        title: node.textContent?.trim().slice(0, 240) ?? '', tag: node.localName, via,
        size: Math.round(box.width) + ' × ' + Math.round(box.height) + ' px',
        font: parseFloat(getComputedStyle(node).fontSize).toFixed(1).replace(/\.0$/, '') + ' px',
      })
    }
    function choose(e: MouseEvent) {
      if (!(e.target instanceof Element) || e.target.closest('button,a,summary,input') ||
          window.getSelection()?.type === 'Range') return
      const selected = e.target.closest('h1,h2[id],h3[id]')
      if (!selected || selected.closest('[hidden]')) return
      if (selected.matches('h1')) pin('title')
      else if (headings?.some(h => h.id === selected.id)) pin(selected.id)
    }
    main.classList.add(ui.tracking)
    target.classList.add(ui.marked)
    main.addEventListener('click', choose)
    measure(target)
    const resize = new ResizeObserver(() => measure(target))
    resize.observe(target)
    const remeasure = () => measure(target)
    window.addEventListener('resize', remeasure)
    return () => {
      element.current = null
      resize.disconnect()
      window.removeEventListener('resize', remeasure)
      main.classList.remove(ui.tracking)
      target.classList.remove(ui.marked)
      main.removeEventListener('click', choose)
    }
  }, [active, headings, id, pin])
  return { live, element }
}

function BuildRecord({ report }: { report: ArticleReport }) {
  const { page } = report
  return <details className={ui.record}>
    <summary>本文的构建记录</summary>
    <ol className={styles.timeline}>
      <li><strong>解析 MDX</strong>
        <small>{report.file} · {report.lines} 行 · {size(report.bytes)}，识别出 {report.paragraphs} 个段落和 {report.blocks} 个代码块。</small>
      </li>
      <li><strong>Shiki 代码高亮</strong>
        <small>{report.highlighted ? '用 github-dark 主题为 ' + report.highlighted + ' 块代码生成了 ' + report.spans + ' 个带样式的 span。' : '本文没有交给 Shiki 处理的代码块。'}</small>
      </li>
      <li><strong>生成标题锚点</strong>
        <small>插件处理了 {report.headings} 个带 ID 的标题，新分配了 {report.generated} 个 ID。组件中的标题在渲染时才会展开。</small>
        {report.anchors.map(item => <span key={item.id}>{item.line ? '第 ' + item.line + ' 行 · ' : ''}{item.level} → #{item.id}</span>)}
      </li>
      <li><strong>编译为 React 组件</strong>
        <small>浏览器侧的 MDX 模块为 {size(report.moduleBytes)}，后面还会打包。</small>
      </li>
      <li><strong>生成静态 HTML</strong>
        <small>{page ? size(page.bytes) + ' · 里面有 ' + page.sections + ' 个章节标题和 ' + page.blocks + ' 个高亮块。体积均为压缩前大小。' : '当前没有静态快照。'}</small>
      </li>
    </ol>
  </details>
}

function escaped(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export default function ArticleJourney({ report, reading, stage, move, focus, pin, active, open, source, onFocus }: Props) {
  const { page, sources } = report
  const main = report.anchors.find(h => h.level === 'h1')?.id
  const headings = reading?.headings ?? []
  const locked = focus === 'title' || headings.some(h => h.id === focus) ? focus : undefined
  const chapter = locked === 'title' ? '' : locked ?? reading?.activeId ?? ''
  const id = chapter || main || ''
  const { element, live } = useHeading(id, reading, active, pin)
  const [origin, keep] = useState<number>()
  const locating = useRef<number>(0)
  useEffect(() => () => cancelAnimationFrame(locating.current), [])
  const item = sources?.find(h => h.id === id)
  const sourceLine = item?.source ?? (!chapter ? report.titleLine : undefined)
  const section = page?.outline?.find(h => h.id === id)
  const index = stages.findIndex(s => s.id === stage)
  const step = stages[index]
  const next = stages[index + 1]
  const tag = live?.tag ?? (chapter ? section?.level : 'h1')
  const title = live?.title ?? section?.text ?? report.titleLine?.slice(2)
  const file = report.file?.split('/').at(-1) ?? 'MDX'
  const viaComponent = chapter && !sourceLine?.startsWith('#')
  const staticTitle = !chapter ? page?.heading : section &&
    '<' + section.level + ' id="' + section.id + '">' + escaped(section.text) + '</' + section.level + '>'
  const lastBuild = import.meta.env.DEV && page
  const via = live?.via
  const current = headings.find(h => h.id === reading?.activeId)

  function locate() {
    onFocus()
    if (origin === undefined) keep(window.scrollY)
    cancelAnimationFrame(locating.current)
    locating.current = requestAnimationFrame(() => {
      element.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }

  return <ol className={ui.journey} aria-label="文章生成过程">
    <li className={ui.controls}>
      <select aria-label="追踪标题" value={locked ?? ''} onChange={event => {
        const value = event.target.value
        pin(value || undefined)
        if (value) locate()
      }}>
        <option value="">跟随阅读 · {current?.text ?? '主标题'}</option>
        <option value="title">主标题</option>
        {headings.map(h => <option key={h.id} value={h.id}>{h.level === 3 ? '　' : ''}{h.text}</option>)}
      </select>
      <button type="button" onClick={locate}><Crosshair size={15}/>定位原文</button>
    </li>
    <li>
      <div className={ui.rail} role="group" aria-label="生成步骤">
        {stages.map(({ id, label, icon: Icon }, i) =>
          <button type="button" key={id} data-visited={i < index} aria-current={stage === id ? 'step' : undefined}
            onClick={() => move(id)}><span><Icon size={17}/></span>{label}</button>)}
      </div>
      <div className={ui.card} aria-live="polite">
        <div key={stage} className={ui.frame}>
          {stage === 'source' && <>
            <small>{file}{item && ' · 第 ' + item.line + ' 行'}</small>
            <code>{sourceLine ?? title}</code>
            <p>{sourceLine?.startsWith('#') ? '开头的 ' + sourceLine.split(' ')[0] + ' 表示' + (' 一二三'[Number(tag?.slice(1))] ?? '') + '级标题。MDX 还能在文字之间插入交互组件。' :
              sourceLine ? '这一行直接写了标题组件，id 是这节的地址。' :
              report.suppliedTitle && !chapter ? '原稿缺少主标题，构建时从文章目录补上。' : '这是页面上的标题。它没有可直接展示的单行原稿。'}</p>
          </>}
          {stage === 'build' && <>
            <small>{viaComponent ? 'React 标题组件' : '解析 MDX · 生成标题锚点'}</small>
            <code>{tag}{id && ' → #' + id}</code>
            <p>{viaComponent ? '组件渲染时输出这个标题。目录会通过它的 id 跳到这里。' :
              '构建工具把正文编译成 React 组件。' + (id ? '标题有了 id，链接就能指向这一行。' : '这个标题没有独立的锚点。')}</p>
          </>}
          {stage === 'html' && <>
            <small>{!page ? '开发模式 · 未生成快照' : (lastBuild ? '上次构建' : '静态 HTML') + (chapter ? ' · 标题文字' : ' · index.html')}</small>
            {staticTitle && <code>{staticTitle}</code>}
            <p>{!page ? '生成生产版本后，就能对照真正的 HTML。当前仍能查看浏览器中的标题。' :
              staticTitle ? '发布前，React 已把标题写进 HTML。直接打开页面时，浏览器拿到这份文件就能显示文字。' :
              '静态样本没有收录这行标题。浏览器可以在交互时再生成内容。'}</p>
          </>}
          {stage === 'live' && <>
            <small className={styles.live}>{via} · 实测</small>
            <strong>{title}</strong>
            {live && <span>{live.tag} · {live.size} · 字号 {live.font}</span>}
            <p>{via === '站内切换' ? '这次在站内打开，路由加载文章组件，沿用原来的页面外壳。' :
              via === '静态页接管' ? '这次从静态页进入。React 接好事件，你就能使用「拆解本文」了。' :
              '这次由浏览器挂载 React 组件。生产首访时，React 会接管已有的静态正文。'}</p>
          </>}
        </div>
        <div className={ui.actions}>
          <button type="button" disabled={!index} onClick={() => move(stages[index - 1].id)}>上一步</button>
          {next ? <button type="button" onClick={() => move(next.id)}>下一步 · {next.label} <ArrowRight size={14}/></button> :
            <button type="button" onClick={() => open('接管实验')}>亲手接管 <ArrowRight size={14}/></button>}
        </div>
      </div>
      <div className={ui.foot}>
        {origin === undefined ? <small>也可以直接点正文标题</small> :
          <button type="button" onClick={() => {
            cancelAnimationFrame(locating.current)
            window.scrollTo({ top: origin, behavior: 'instant' })
            keep(undefined)
            pin(undefined)
          }}><RotateCcw size={13}/>回到原处</button>}
        <button type="button" onClick={() => source(stage === 'build' && viaComponent ? '章节标题' : step.file)}>看这步源码 ↗</button>
      </div>
    </li>
    <li className={ui.questions}>
      <button type="button" onClick={() => open('接管实验')}>没有 JavaScript，能点吗？<ArrowRight size={14}/></button>
      {!!page?.code.length && <button type="button" onClick={() => open('代码高亮')}>对比高亮前后 <small>Shiki · {page.blocks} 块</small></button>}
      <button type="button" onClick={() => open('阅读目录')}>目录怎么知道读到哪了？<small>{headings.length ? headings.length + ' 项' : '学习路径'}</small></button>
      <button type="button" onClick={() => open('静态页面')}>查看静态产物 <small>{page ? size(page.bytes) : '浏览器现场'}</small></button>
    </li>
    <li>
      {sourceLine && <details className={ui.record}>
        <summary>追踪这一行标题</summary>
        <small>{report.file ?? 'MDX 原文'}{item && ' · 第 ' + item.line + ' 行'}</small>
        <pre tabIndex={0}><code>{sourceLine}</code></pre>
        {staticTitle && <><small>静态 HTML{lastBuild && ' · 上次构建'}{chapter && ' · 仅保留标题文字与锚点'}</small>
          <pre tabIndex={0}><code>{staticTitle}</code></pre></>}
      </details>}
      <BuildRecord report={report}/>
    </li>
  </ol>
}
