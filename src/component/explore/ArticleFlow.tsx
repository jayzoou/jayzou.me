import { articleFiles } from '../../../shared/explore/site'
import type { Shared } from '../../lib/explore/share'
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
const labs = ['代码高亮', '阅读目录', '静态页面'] as const
type Lab = typeof labs[number]
const views = ['观察', '实验', '源码'] as const
type Reading = ReturnType<typeof articleReading.snapshot>
const size = (bytes: number) => (bytes / 1024).toFixed(1) + ' KiB'

function Pipeline({ report, reading, open }: { report: ArticleReport; reading: Reading; open: (lab: Lab) => void }) {
  const { page } = report
  const current = reading?.headings.find(h => h.id === reading.activeId)
  return <>
    <div className={styles.metrics}>
      <div><small>MDX 输入</small><strong>{size(report.bytes)}</strong></div>
      <div><small>高亮代码</small><strong>{report.highlighted} 块</strong></div>
      <div><small>静态 HTML</small><strong>{page ? size(page.bytes) : '—'}</strong></div>
    </div>
    <small>按处理顺序展示。体积均为压缩前大小。</small>
    <ol className={styles.timeline} aria-label="文章生成过程">
      <li><strong>解析 MDX</strong>
        <small>{report.lines} 行输入，转换后的语法树包含 {report.paragraphs} 个段落和 {report.blocks} 个代码块。JSX 组件留到渲染时展开。</small>
        {report.titleLine && <details className={styles.drill}>
          <summary>追踪这一行标题</summary>
          <small>MDX 原文</small><pre tabIndex={0}><code>{report.titleLine}</code></pre>
          <small>解析成 h1 节点后，标题插件分配锚点，React 再把它渲染为 HTML。</small>
          {page?.heading && <pre tabIndex={0}><code>{page.heading}</code></pre>}
        </details>}
      </li>
      <li><strong>Shiki 代码高亮</strong>
        <small>{report.highlighted ? 'github-dark 主题生成 ' + report.spans + ' 个带样式的 span。颜色随 HTML 一起送达。' : '本篇没有经过 Shiki 高亮的代码块。'}</small>
        {page?.code.length ? <button type="button" onClick={() => open('代码高亮')}>对比高亮前后 →</button> : null}
      </li>
      <li><strong>生成标题锚点</strong>
        <small>插件处理了 {report.headings} 个带 ID 的一至三级标题，其中新分配 {report.generated} 个 ID。{report.suppliedTitle && '另用文章目录补上了主标题。'}</small>
        {report.anchors.map(item => <span key={item.id}>{item.line ? '第 ' + item.line + ' 行 · ' : ''}{item.level} → #{item.id}</span>)}
      </li>
      <li><strong>编译为 React 组件</strong>
        <small>浏览器侧 MDX 转换后的模块为 {size(report.moduleBytes)}，还要经过打包。服务端构建会加载全部页面组件。</small>
      </li>
      <li><strong>生成静态 HTML</strong>
        <small>{page ? '静态正文含 ' + page.sections + ' 个带锚点的二、三级标题和 ' + page.blocks + ' 个高亮块。组件也能输出标题。构建最后写入页面元数据。' : '当前只有开发编译记录。生产构建后才有静态页面快照。'}</small>
        {page && <button type="button" onClick={() => open('静态页面')}>查看静态产物 →</button>}
      </li>
      <li><strong>浏览器接管与目录生成</strong>
        <small>直接访问时 React 接管静态正文，站内导航按需加载文章。目录读取可见的二、三级标题，跳过隐藏内容。</small>
        <span className={styles.live}>当前 {reading?.headings.length ?? 0} 项{current && ' · ' + current.text}</span>
        <button type="button" onClick={() => open('阅读目录')}>试试目录层级 →</button>
      </li>
    </ol>
  </>
}

function Highlight({ report, mode, setMode }: {
  report: ArticleReport; mode: Seed['highlight']; setMode: (value: Seed['highlight']) => void
}) {
  const page = report.page
  if (!page?.code.length) return <p>{page ? '本篇没有可预览的高亮代码，可试试目录实验。' : '开发模式下暂时没有生产 HTML 样本。'}</p>
  return <>
    <p>静态页面的第一个高亮块，最多展示前六行。{report.language && '首个 MDX 代码块标注为 ' + report.language + '。'}</p>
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
    if (page) setHead({ title: document.title,
      canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? '',
      description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? '' })
  }, [page])
  if (!page) return <p>当前为开发模式，静态快照在生产构建时生成。</p>
  const data = live && head ? head : page
  return <>
    <p>对照构建完成时的 head 和浏览器当前页面的元数据。两者都读取站点文章目录。</p>
    <div className={styles.suggestions}>
      <button type="button" aria-pressed={!live} onClick={() => showLive(false)}>构建产物</button>
      <button type="button" aria-pressed={live} onClick={() => showLive(true)}>浏览器现场</button>
    </div>
    <div className={styles.readout}>
      <small>title</small><p>{data.title}</p><small>description</small><p>{data.description}</p>
      <small>canonical</small><p>{data.canonical}</p>
    </div>
    {page.heading && <><h3>构建时的正文标题</h3><pre tabIndex={0}><code>{page.heading}</code></pre>
      <small>正文标题来自 MDX 或组件，可以和浏览器标签页里的 title 不同。</small></>}
    <p>静态文件 · {report.path}/index.html · {page.bytes} 字节</p>
  </>
}

const files = {
  '标题锚点': { path: articleFiles.标题锚点, load: () => import('../../../scripts/rehype-headings.ts?raw') },
  '编译记录': { path: articleFiles.编译记录, load: () => import('../../../scripts/article-trace.ts?raw') },
  '代码复制': { path: articleFiles.代码复制, load: () => import('../CodeBlock.tsx?raw') },
  '目录生成': { path: articleFiles.目录生成, load: () => import('../ArticleHeadings.tsx?raw') },
  '静态渲染': { path: articleFiles.静态渲染, load: () => import('../../main.tsx?raw') },
  '页面信息': { path: articleFiles.页面信息, load: () => import('../../../scripts/enrich-html.mjs?raw') },
}
function Source() {
  const [file, select] = useState<(typeof files)[keyof typeof files]>(files['标题锚点'])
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
    <pre tabIndex={0}><code>{source || '正在加载…'}</code></pre>
  </>
}

function Inspector({ article, seed }: { article: Article; seed?: Seed }) {
  const [highlight, setHighlight] = useState<Seed['highlight']>(seed?.highlight ?? '高亮')
  const [outline, setOutline] = useState<Seed['outline']>(seed?.outline ?? '全部')
  const [live, showLive] = useState(seed?.live ?? false)
  const anchor = useRef(seed?.anchor)
  const [view, select] = useState<typeof views[number]>(seed?.view ?? '观察')
  const [lab, change] = useState<Lab>(seed?.lab ?? '代码高亮')
  const [report, setReport] = useState<ArticleReport | null>()
  const [attempt, retry] = useState(0)
  const current = useSyncExternalStore(articleReading.subscribe, articleReading.snapshot)
  const reading = current?.path === article.path ? current : undefined
  const path = normalizeRoute(article.path)
  useEffect(() => {
    const id = anchor.current
    if (!id || !reading?.headings.some(h => h.id === id)) return
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start' })
      anchor.current = undefined
    })
    return () => cancelAnimationFrame(frame)
  }, [reading?.headings])
  useEffect(() => {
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
  }, [path, attempt])
  function experiment(next: Lab) {
    select('实验')
    change(next)
  }
  return <>
    <div className={styles.tabs} role="group" aria-label="文章拆解视图">
      {views.map(item => <button type="button" key={item} aria-pressed={view === item} onClick={() => {
          if (item === '实验' && lab === '代码高亮' && !report?.page?.code.length) change('阅读目录')
          select(item)
        }}>{item}</button>)}
    </div>
    <div key={view} className={styles.content + ' ' + styles.articleFlow}>
      <h2>{article.title}</h2>
      {view === '源码' ? <Source /> : <>
        {report === undefined && <p role="status">正在读取本文的编译记录…</p>}
        {report === null && <div role="status">
          <p>本文的构建记录暂不可用。仍可查看实时目录与源码。</p>
          <button type="button" onClick={() => { setReport(undefined); retry(n => n + 1) }}>重新读取</button>
        </div>}
        {report === undefined ? null : view === '观察' && report ? <Pipeline report={report} reading={reading} open={experiment} /> : <>
          {view === '实验' && report && <div className={styles.suggestions}>
            {labs.map(item => <button key={item} type="button" aria-pressed={lab === item} onClick={() => change(item)}>{item}</button>)}
          </div>}
          {report && lab === '代码高亮' ? <Highlight report={report} mode={highlight} setMode={setHighlight} /> : report && lab === '静态页面'
            ? <StaticPage report={report} live={live} showLive={showLive} /> : <Outline reading={reading} mode={outline} change={setOutline} />}
        </>}
        {report && <ShareLink data={{ kind: 'article', path, view, lab, highlight, outline, live,
          anchor: reading?.activeId || undefined }} />}
      </>}
    </div>
  </>
}

export default function ArticleFlow({ seed }: { seed?: Seed }) {
  const { pathname } = useLocation()
  const article = getArticle(pathname)
  if (article?.status === 'published') return <Inspector seed={seed?.path === normalizeRoute(article.path) ? seed : undefined} key={article.path} article={article} />
  return <div className={styles.content}>
    <h2>从一篇文章开始</h2>
    <p>打开任意已发布文章，沿着编译记录查看代码高亮、标题锚点、静态页面和实时目录。</p>
    {articles.filter(item => item.status === 'published').slice(0, 3).map(item =>
      <Link className={styles.article} key={item.path} to={item.path}>{item.title} →</Link>)}
    <Link className={styles.article} to="/posts/">浏览全部文章 →</Link>
  </div>
}
