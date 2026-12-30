import { useEffect, useState } from 'react'
import { ArrowRight, Heart, Plug, Power, RotateCcw } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { createCounter } from '../../../shared/ai/counter'
import Machine from './Machine'
import { assembled, empty, keys as positions } from './assembly'
import { modules, parts, type Module } from './inventory'
import { questions, sourceTitle, sourceUrl } from './evidence'
import s from './Inside.module.css'

function RecordCheck() {
  const [reading, setReading] = useState('')
  const [attempt, request] = useState(0)
  useEffect(() => {
    if (!attempt) return
    const controller = new AbortController()
    async function verify() {
      const [response, { articleReport }] = await Promise.all([
        fetch('/posts/js_core/article-trace.json', { signal: controller.signal }),
        import('../../lib/explore/articleReport'),
      ])
      const data = articleReport.parse(await response.json())
      const line = data.sources?.find(entry => entry.id === 'heading-9')
      const title = data.page?.outline?.find(entry => entry.id === 'heading-9')
      if (data.path !== '/posts/js_core' || line?.source !== sourceTitle || title?.level !== 'h3' || title.text !== '两只猫，各自计数') {
        throw new Error('Article trace no longer matches the example')
      }
      if (!controller.signal.aborted) setReading('已核对原稿第 ' + line.line + ' 行 → h3 · ' + title.id + ' · ' + title.text)
    }
    void verify().catch(() => {
      if (!controller.signal.aborted) setReading('构建记录不可用或内容已更新，请在原文核对。')
    })
    return () => controller.abort()
  }, [attempt])
  return <>
    <button type="button" className={s.textLink} onClick={() => { setReading('正在读取…'); request(n => n + 1) }}>核对构建记录 ↗</button>
    {reading && <small role="status">{reading} <Link to="/posts/js_core/?mode=read#heading-9">打开原文 →</Link></small>}
  </>
}

const topics = {
  react: ['拔掉 React，还剩下什么？', 'hydrate'],
  mdx: ['按钮是怎么写进文章的？', 'components'],
  static: ['谁提前印好了这张网页？', 'routes'],
  assets: ['少下载的 27,697 B 去了哪？', 'assets'],
  assistant: ['阿橘怎么找到这段原文？', 'bm25'],
}
const counters = () => [createCounter(), createCounter()]

type Props = { part: Module; trials: string[]; mark: (text: string) => void }
export default function Workbench({ part, trials, mark }: Props) {
  const navigate = useNavigate()
  const [{ installed, action }, install] = useState({ installed: assembled, action: 'initial' })
  const live = installed.react && installed.mdx
  const [likes, setLikes] = useState([0, 0])
  const [pair, reset] = useState(counters)
  const [mdx, select] = useState(1)
  const [route, switchRoute] = useState(0)
  const [assets, measure] = useState(0)
  const [question, ask] = useState(1)
  const model = installed.assistant
  const source = questions[question]
  const next = positions[(positions.indexOf(part) + 1) % positions.length]
  function choose(value: Module) {
    if (value !== part) void navigate('?part=' + value, { preventScrollReset: true })
  }
  function fit(id: Module, inPlace: boolean) {
    choose(id)
    install(previous => ({ installed: { ...previous.installed, [id]: inPlace }, action: 'single' }))
    mark((inPlace ? '装回 ' : '拆下 ') + modules[id])
  }
  function fitAll(on: boolean) {
    choose('react')
    install({ installed: on ? assembled : empty, action: 'all' })
    mark(on ? '整机复原' : '整机拆解')
  }
  function advance() {
    if (part === 'mdx') select((mdx + 1) % 3)
    if (part === 'static') switchRoute(1 - route)
    if (part === 'assets') measure((assets + 1) % 3)
    if (part === 'assistant') ask((question + 1) % questions.length)
    mark(modules[part])
  }
  function like(index: number) {
    if (!live) return
    const count = pair[index]()
    setLikes(previous => previous.map((n, i) => i === index ? count : n))
    mark('点赞')
  }
  function options(labels: string[], value: number, change: (i: number) => void) {
    return <div className={s.options}>{labels.map((label, i) =>
      <button type="button" key={label} aria-pressed={value === i} onClick={() => {
        change(i)
        mark(modules[part])
      }}>{label}</button>)}</div>
  }

  return <div className={s.page}><section id="machine" className={s.hero} aria-label="博客机">
    <header className={s.title}>
      <div className={s.kicker}><i /> JZ–01 <span/> 本站幕后<Link className={s.skip} to="/inside/#parts">{parts.length} 个问题 ↘</Link></div>
      <h1>阿橘的<span>博客机</span></h1>
      <p>给猫点个赞，再拖出零件，看看屏幕上还剩什么。</p>
    </header>
    <Machine display={{ likes, mdx, route, assets, question }} bulk={action === 'all'} touched={action !== 'initial'}
      {...{ installed, fit, fitAll, like, part, choose, trials, advance }} />
    <div className={s.deck}>
      <div className={s.parts} role="group" aria-label="机身部件">
        {positions.map((key, i) => <button type="button" key={key} data-out={!installed[key]} aria-description={installed[key] ? '已安装' : '已拆下'} onClick={() => choose(key)} aria-pressed={part === key}>
          <small>0{i + 1}</small>{modules[key]}
        </button>)}
      </div>
      <span className="sr-only" aria-live="polite">{topics[part][0]}</span>
      <div className={s.panel} key={part}>
        <h2>{topics[part][0]}</h2>
        {part === 'react' && <>
          <p>{!installed.mdx ? '卡带里是文章原稿。没有它，这次构建连猫和按钮都印不出来。装回 MDX 再试试。'
            : !installed.static && !live ? '没有预先印好的 HTML，浏览器也没有 React 来绘制文章。这次连猫都看不到了。'
            : !live ? '静态 HTML 里已经有猫、文字和按钮。此刻模拟脚本尚未接管，点赞无效。装回后恢复刚才的实验。'
            : !installed.static ? '这里模拟脚本已加载。没有预先印好的正文，读者要等 React 运行起来，才能看到这两只猫。'
            : likes[0] + likes[1] ? 'React 接收点击，更新屏幕。两次 createCounter() 创建了两个闭包，各自记住一只猫的赞数。'
            : '给阿橘点两次赞，看看芝麻的数字。再拔下绿色电路板，猜猜屏幕上还会留下什么。'}</p>
          <div className={s.buttons}>
            {['阿橘', '芝麻'].map((name, i) => <button type="button" key={name} disabled={!live} className={i ? s.alt : s.fire} onClick={() => like(i)}>
              <Heart size={16} fill="currentColor" aria-hidden />{name} <b>{live ? likes[i] : 0}</b>
            </button>)}
            <button type="button" className={installed.react ? s.alt : s.fire} onClick={() => fit('react', !installed.react)}>
              <Plug size={16} aria-hidden/>{installed.react ? '拔下' : '装回'} React
            </button>
          </div>
          <div className={s.live}>
            <span role="status" data-off={!live}>{!installed.mdx ? '缺少 MDX' : live ? 'React 已接管' : '模拟未接管'}<span className="sr-only">，阿橘 {live ? likes[0] : 0} 赞，芝麻 {live ? likes[1] : 0} 赞</span></span>
            <button type="button" onClick={() => { reset(counters()); setLikes([0, 0]) }}><RotateCcw size={13} aria-hidden/>清零</button>
          </div>
        </>}
        {part !== 'react' && part !== 'assistant' && <div className={s.live}>
          <span role="status" data-off={!installed[part]}>{installed[part] ? '已安装' : {
            mdx: '未插卡，以下是原稿预览', static: '缺少预渲染，以下是正常流程', assets: '仪表离线，仍可查看历史读数',
          }[part]}</span>
          <button type="button" onClick={() => fit(part, !installed[part])}>
            <Plug size={14} aria-hidden/>{installed[part] ? '拆下' : '装回'} {modules[part]}
          </button>
        </div>}
        {part === 'mdx' && <>
          {options(['标题', '点赞按钮', '计数器'], mdx, select)}
          <code className={s.output}>{[sourceTitle, '<Counters />', 'const a = createCounter()\nconst b = createCounter()'][mdx]}</code>
          <p>{['原稿里的 Heading3 指定了章节锚点。编译时，MDX 把标题和段落一起变成 React 元素。', '在《简明 JavaScript》的正文中插入一行 JSX，就把整个实验装进了文章。', '组件给两只猫分别创建函数。点哪一只，就调用它自己的函数。'][mdx]}</p>
          <Link className={s.textLink} to="/posts/js_core/?mode=read#heading-9">去看两只猫的原文 →</Link>
        </>}
        {part === 'static' && <>
          {options(['直接打开网址', '站内切换'], route, switchRoute)}
          <code className={s.output}>{route ? 'Link → React Router → lazy()' : '<h3 id="heading-9">两只猫，各自计数</h3>'}</code>
          <p>{route ? '导航和布局留在原地，按需载入目标页的 MDX 模块和阅读布局。缓存会影响实际请求。' : 'SidePages 在构建时用 React 生成静态 HTML。打开网址先读到正文，再由浏览器里的脚本接管交互。'}</p>
          <RecordCheck />
        </>}
        {part === 'assets' && <>
          {options(['原版', '只接插件', '拆分依赖'], assets, measure)}
          <div className={s.gauge} role="status">
            <b>{['220,101 B', '节省 0 B', '192,404 B'][assets]}</b>
            {['47 次请求', '产物逐字节相同', '46 次请求 · −12.58%'][assets]}
            <div><i style={{ width: assets === 2 ? '87.42%' : '100%' }}/></div>
          </div>
          <p>{['旧版实测，统计《简明 JavaScript》打开后、滚动前的同源响应体。事件循环练习把服务端校验代码也带到了浏览器。', '这组旧版实验只分析了依赖。当前的 AssetTally 0.2.0 还会按页添加预加载提示。', '共用模块只留题目数据，把校验留在 API。手机 FCP 中位数 500 → 504 ms，三轮测量无法证明绘制变快。'][assets]}</p>
          <a className={s.textLink} href={sourceUrl('docs/assettally.md')} target="_blank" rel="noreferrer">历史对照 · 2026-12-20 ↗</a>
        </>}
        {part === 'assistant' && <>
          {options(questions.map(q => q.label), question, ask)}
          <p>{source.text}</p>
          <Link className={s.output} to={'/posts/js_core/?mode=read#heading-' + source.section}>§ {source.section} “{source.quote}” ↗</Link>
          <p>{model ? source.hint : '生成已关闭，站内检索仍能找到上面的原文。'}</p>
          <button type="button" className={s.textLink} onClick={() => fit('assistant', !model)}>
            <Power size={14} aria-hidden/>{model ? '断开' : '接回'}千问
          </button>
          <small>检索样本 · 讲解为本地示意</small>
        </>}
      </div>
      <div className={s.next}>
        <Link to={'?part=' + part + '&item=' + topics[part][1] + '#parts'}>查看实现和源码 ↘</Link>
        <button type="button" onClick={() => choose(next)}>{next === 'react' ? '回到' : '下一件'} {modules[next]} <ArrowRight size={16} aria-hidden/></button>
      </div>
    </div>
  </section></div>
}
