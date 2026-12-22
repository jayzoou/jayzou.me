import ViewSwitch from './ViewSwitch'
import { articleFiles } from '../../../shared/explore/site'
import type { Shared } from '../../lib/explore/share'
import ArticleJourney from './ArticleJourney'
import ArticleHandoff from './ArticleHandoff'
import ui from './ArticleJourney.module.css'
import ShareLink from './ShareLink'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { articles, getArticle, type Article } from '../../content/catalog'
import { visibleHeadings } from '../articleHeadingsContext'
import { articleReading } from '../../lib/explore/articleReading'
import { articleReport, type ArticleReport } from '../../lib/explore/articleReport'
import { normalizeRoute } from '../../lib/pageRoutes'
import styles from './Explore.module.css'

type Seed = Shared<'article'>
const labs = ['接管实验', '代码高亮', '阅读目录', '静态页面'] as const
type Lab = typeof labs[number]
const views = ['观察', '实验', '源码'] as const
type Reading = ReturnType<typeof articleReading.snapshot>

function CodeLocation({ sample, folded, onFocus }: FlowProps & { sample: string }) {
  const [target, select] = useState<HTMLPreElement>()
  const [origin, remember] = useState<number>()
  useEffect(() => {
    // The sample belongs to the first static block. A different visible
    // component or lesson mode can change which blocks are mounted.
    const first = document.querySelector<HTMLPreElement>('main pre.shiki')
    select(first && !first.closest('[hidden]') && first.textContent?.startsWith(sample) ? first : undefined)
  }, [sample, folded])
  useEffect(() => {
    if (folded || !target || origin === undefined) return
    const opened: HTMLDetailsElement[] = []
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement && !parent.open) {
        opened.push(parent)
        parent.open = true
      }
    }
    target.classList.add(ui.marked)
    const frame = requestAnimationFrame(() => {
      const top = window.scrollY + target.getBoundingClientRect().top - 78
      window.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
    return () => {
      cancelAnimationFrame(frame)
      target.classList.remove(ui.marked)
      opened.forEach(item => { item.open = false })
    }
  }, [origin, target, folded])
  return <div className={ui.codeJump}>
    <small>{import.meta.env.DEV ? '上次构建' : '静态 HTML'} · 首个高亮块，最多六行</small>
    {target && <button type="button" onClick={() => {
      onFocus()
      if (origin === undefined) remember(window.scrollY)
      else { remember(undefined); window.scrollTo({ top: origin, behavior: 'instant' }) }
    }}>{origin === undefined ? '定位正文代码' : '回到原处'}</button>}
  </div>
}

function Highlight({ report, mode, setMode, ...props }: FlowProps & {
  report: ArticleReport; mode: Seed['highlight']; setMode: (value: Seed['highlight']) => void
}) {
  const page = report.page
  if (!page?.code.length) return <p>{page ? '本篇没有可预览的高亮代码，可试试目录实验。' : '开发模式下暂时没有生产 HTML 样本。'}</p>
  return <>
    <CodeLocation {...props} sample={page.code.map(line => line.map(part => part.value).join('')).join('\n')}/>
    <p>发布时，Shiki 就把颜色写进了 HTML。切到「纯文本」，再看一眼同一行代码。</p>
    <div className={styles.suggestions}>{(['纯文本', '高亮', 'HTML'] as const).map(choice =>
      <button type="button" key={choice} aria-pressed={mode === choice} onClick={() => setMode(choice)}>{choice}</button>)}</div>
    <pre tabIndex={0} aria-label="代码样本"><code>{mode === 'HTML' ? page.html
      : mode === '纯文本' ? page.code.map(line => line.map(part => part.value).join('')).join('\n')
      : page.code.map((line, i) =>
      <span key={i}>{i > 0 && '\n'}{line.map((part, j) =>
        <span key={j} style={{ color: part.color }}>{part.value}</span>)}</span>)}</code></pre>
    <small>{mode === 'HTML' ? '截取静态结构的开头。每个 span 的 style 决定颜色。' : '切换时只改变样本颜色。正文的复制按钮仍按原缩进提取纯文本。'}</small>
  </>
}

function PathOutline() {
  const [paths, setPaths] = useState<{ anchor: string; title: string }[]>([])
  useEffect(() => {
    const buttons = document.querySelectorAll<HTMLElement>('main [data-path-anchor]')
    setPaths(Array.from(buttons).flatMap(({ dataset: { pathAnchor, pathTitle } }) =>
      pathAnchor && pathTitle ? [{ anchor: pathAnchor, title: pathTitle }] : []))
  }, [])
  if (!paths.length) return <p>当前正文没有可见的二、三级标题。互动文章可以切换到直接阅读后再查看。</p>
  return <>
    <p>这篇教程按学习路径组织，点击路径打开第一个节点。</p>
    {paths.map(item => <Link className={styles.article} key={item.anchor} to={'#' + item.anchor}>{item.title}</Link>)}
  </>
}

function Outline({ reading, mode, change }: {
  reading: Reading; mode: Seed['outline']; change: (value: Seed['outline']) => void
}) {
  if (!reading?.headings.length) return <PathOutline />
  const { headings, activeId } = reading
  const visible = mode === '仅二级' ? headings.filter(item => item.level === 2)
    : visibleHeadings(headings, activeId, mode === '全部').visible
  return <>
    <p>滚动正文或点击下方锚点，观察当前章节。桌面目录仅展开当前分组，手机目录列出全部可见项。</p>
    <div className={styles.suggestions}>{(['全部', '仅二级', '当前分组'] as const).map(choice =>
      <button type="button" key={choice} aria-pressed={mode === choice} onClick={() => change(choice)}>{choice}</button>)}</div>
    <p>展示 {visible.length} / {headings.length} 项 · 只改变面板副本</p>
    {visible.map(h => <a key={h.id} className={styles.article} href={'#' + h.id}
      aria-current={activeId === h.id ? 'location' : undefined} style={{ paddingLeft: h.parentId ? '1rem' : 0 }}>
      {h.text} <small>h{h.level} · #{h.id}</small>
    </a>)}
  </>
}

function StaticPage({ report, live, showLive }: {
  report: ArticleReport; live: boolean; showLive: (value: boolean) => void
}) {
  const page = report.page
  const [head, setHead] = useState<Pick<NonNullable<typeof page>, 'title' | 'description' | 'canonical'>>()
  useEffect(() => {
    setHead({ title: document.title,
      canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? '',
      description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? '' })
  }, [page])
  const data = live ? head : page ?? head
  if (!data) return <p>正在读取当前页面…</p>
  return <>
    <p>{page ? '对照构建完成时的 head 和浏览器当前的页面信息。' : '暂无静态快照，下方是浏览器中的页面信息。'}</p>
    <div className={styles.suggestions}>
      <button type="button" disabled={!page} aria-pressed={!!page && !live} onClick={() => showLive(false)}>{import.meta.env.DEV ? '上次构建' : '构建产物'}</button>
      <button type="button" aria-pressed={live || !page} onClick={() => showLive(true)}>浏览器现场</button>
    </div>
    <div className={styles.readout}>
      <small>title</small><p>{data.title}</p><small>description</small><p>{data.description}</p>
      <small>canonical</small><p>{data.canonical}</p>
    </div>
    {page?.heading && <><h3>构建时的正文标题</h3><pre tabIndex={0}><code>{page.heading}</code></pre>
      <small>正文标题来自 MDX 或组件，可以和浏览器标签页里的 title 不同。</small></>}
    {page && <p>静态文件 · {report.path}/index.html · {page.bytes} 字节</p>}
  </>
}

const files = {
  '标题锚点': { path: articleFiles.标题锚点, load: () => import('../../../scripts/rehype-headings.ts?raw') },
  '章节标题': { path: articleFiles.章节标题, load: () => import('../HeadingAnchor.tsx?raw') },
  '编译记录': { path: articleFiles.编译记录, load: () => import('../../../scripts/article-trace.ts?raw') },
  '代码复制': { path: articleFiles.代码复制, load: () => import('../CodeBlock.tsx?raw') },
  '目录生成': { path: articleFiles.目录生成, load: () => import('../ArticleHeadings.tsx?raw') },
  '静态渲染': { path: articleFiles.静态渲染, load: () => import('../../main.tsx?raw') },
  '页面信息': { path: articleFiles.页面信息, load: () => import('../../../scripts/build-site.mjs?raw') },
  '接管实验': { path: articleFiles.接管实验, load: () => import('./ArticleHandoff.tsx?raw') },
}
function Source({ initial }: { initial: keyof typeof files }) {
  const [file, select] = useState<(typeof files)[keyof typeof files]>(files[initial])
  const [source, show] = useState('')
  useEffect(() => {
    let active = true
    void file.load().then(result => {
      if (active) show(result.default)
    }, () => { if (active) show('源码暂时无法加载。') })
    return () => { active = false }
  }, [file])
  return <>
    <div className={styles.suggestions}>{Object.entries(files).map(([label, value]) =>
      <button key={label} type="button" aria-pressed={value === file}
        onClick={() => { if (file !== value) { show(''); select(value) } }}>{label}</button>)}</div>
    <p>{file.path}</p>
    <Link target="_blank" rel="noopener noreferrer" to="/projects/#project-sidepages">打开本站静态生成工具 SidePages ↗</Link>
    <pre tabIndex={0}><code>{source || '正在加载…'}</code></pre>
  </>
}

type FlowProps = { fromFooter?: boolean; seed?: Seed; folded: boolean; onFocus: () => void }

function Inspector({ article, fromFooter, seed, folded, onFocus }: FlowProps & { article: Article }) {
  const [stage, move] = useState<NonNullable<Seed['stage']>>(seed?.stage ?? 'source')
  // Opening from below the article would otherwise select its last passing heading.
  const [focus, pin] = useState(seed ? seed.focus : fromFooter ? 'title' : undefined)
  const [connected, connect] = useState(seed?.connected ?? false)
  const [lit, light] = useState(!!(seed?.connected && seed.lit))
  const [file, chooseFile] = useState<keyof typeof files>('标题锚点')
  const [highlight, setHighlight] = useState<Seed['highlight']>(seed?.highlight ?? '高亮')
  const [outline, setOutline] = useState<Seed['outline']>(seed?.outline ?? '全部')
  const [live, showLive] = useState(seed?.live ?? false)
  const anchor = useRef(seed?.view === '观察' && seed.focus ? seed.focus : seed?.anchor)
  const [view, select] = useState<typeof views[number]>(seed?.view ?? '观察')
  const [lab, change] = useState<Lab>(seed?.lab ?? '接管实验')
  const [report, setReport] = useState<ArticleReport | null>()
  const [attempt, retry] = useState(0)
  const current = useSyncExternalStore(articleReading.subscribe, articleReading.snapshot)
  const reading = current?.path === article.path ? current : undefined
  const path = normalizeRoute(article.path)
  useEffect(() => {
    const id = anchor.current
    if (folded || !id || !reading?.headings.some(h => h.id === id)) return
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start' })
      anchor.current = undefined
    })
    return () => cancelAnimationFrame(frame)
  }, [reading?.headings, folded])
  useEffect(() => {
    if (folded || report !== undefined) return
    const controller = new AbortController()
    async function load() {
      const response = await fetch(path + '/article-trace.json', { signal: controller.signal, cache: 'no-cache' })
      if (!response.ok) throw new Error('Missing build report')
      const data = articleReport.parse(await response.json())
      if (data.path !== path) throw new Error('Unexpected article')
      if (!controller.signal.aborted) setReport(data)
    }
    void load().catch(() => { if (!controller.signal.aborted) setReport(null) })
    return () => controller.abort()
  }, [path, attempt, folded, report])
  function experiment(next: Lab) {
    select('实验')
    change(next)
  }
  return <>
    <ViewSwitch label="文章拆解视图" options={views} value={view} select={item => {
      if (item === '实验' && lab === '代码高亮' && !report?.page?.code.length) change('阅读目录')
      if (item === '源码') chooseFile(view === '实验' && lab === '接管实验' ? '接管实验' : '标题锚点')
      select(item)
    }} />
    <div key={view} className={styles.content + ' ' + styles.articleFlow}>
      <h2 className={ui.articleName}>{article.title}</h2>
      {view === '源码' ? <Source initial={file} /> : <>
        {report === undefined && <p role="status">正在读取本文的编译记录…</p>}
        {report === null && <div role="status">
          <p>本文的构建记录暂不可用。仍可查看实时目录与源码。</p>
          <button type="button" onClick={() => { setReport(undefined); retry(n => n + 1) }}>重新读取</button>
        </div>}
        {report === undefined ? null : view === '观察' && report ? <ArticleJourney
          report={report} reading={reading} active={!folded} onFocus={onFocus}
          stage={stage} move={move} focus={focus} pin={pin} open={experiment}
          source={name => { chooseFile(name); select('源码') }}/> : <>
          {view === '实验' && report && <div className={ui.experiments}>
            {labs.filter(item => item !== '代码高亮' || report.page?.code.length).map(item => <button key={item} type="button" aria-pressed={lab === item} onClick={() => change(item)}>{item}</button>)}
          </div>}
          {report && lab === '接管实验' ? <ArticleHandoff title={report.titleLine?.slice(2) ?? article.title}
            lit={lit} notify={light} connected={connected} change={connect}/> : report && lab === '代码高亮' ? <Highlight
              report={report} mode={highlight} setMode={setHighlight} folded={folded} onFocus={onFocus}/> : report && lab === '静态页面'
            ? <StaticPage report={report} live={live} showLive={showLive} /> : <Outline reading={reading} mode={outline} change={setOutline} />}
        </>}
        {report && <ShareLink data={{ kind: 'article', path, view, lab, highlight, outline, live,
          anchor: reading?.activeId || undefined, stage, focus, connected, lit }} />}
      </>}
    </div>
  </>
}

export default function ArticleFlow({ seed, ...props }: FlowProps) {
  const { pathname } = useLocation()
  const article = getArticle(pathname)
  if (article?.status === 'published') return <Inspector {...props} seed={seed?.path === normalizeRoute(article.path) ? seed : undefined} key={article.path} article={article} />
  return <div className={styles.content}>
    <h2>从一篇文章开始</h2>
    <p>打开任意已发布文章，沿着编译记录查看代码高亮、标题锚点、静态页面和实时目录。</p>
    {articles.filter(item => item.status === 'published').slice(0, 3).map(item =>
      <Link className={styles.article} key={item.path} to={item.path}>{item.title} →</Link>)}
    <Link className={styles.article} to="/posts/">浏览全部文章 →</Link>
  </div>
}
