import { coachOverview, coachUnits } from './coachPaths'
import { inputs } from './foundation'
import { markdownUnits } from './markdownUnits'
import { filterPath, rankingPath } from './retrievalPaths'
import { Daily } from './practice/Daily'
import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Bookmark, BookOpen, Check, ChevronRight, CircleCheck, CodeXml,
  MessageCircle, FlaskConical, GitMerge, FileSearch, FileText, Search, Send, Quote, Monitor, Radio, RefreshCcw, ScrollText, Trophy, Unplug } from 'lucide-react'
import { greeting } from '../../shared/ai/streamLab'
import { streamAt } from './stream'
import { blog, chat, concepts, href, labHref, labs, library, number, paths, projects, siteName, type Project, type Unit } from './course'
import { useProgress, type Progress } from './progress'
import { Cat, NightDesk, NightLibrary } from './NightDesk'
import { SourceTrial } from './SourceTrial'
import './library.css'

export type LessonProps = { unit: Unit; lab: boolean; progress: Progress; lookup?: ReactNode }

const icons = { start: MessageCircle, chunks: CodeXml, stream: Radio, 'lost-ack': ScrollText, conflict: GitMerge, challenge: Trophy,
  import: FileText, search: Search, request: Send, citations: Quote, verify: Trophy }

function Header({ lab, reading, active }: { lab: boolean; reading: boolean; active?: string }) {
  return <header className="mast"><div className="wrap">
    <a href="/" className="brand"><Cat/>{siteName}</a>
    <nav aria-label="主导航">
      <a href="/#courses" aria-current={!active && !lab && !reading ? 'page' : undefined}>课程</a>
      <a href="/labs/" aria-current={lab ? 'page' : undefined}>实验室</a>
      <a href="/projects/" aria-current={active === 'projects' ? 'page' : undefined}>项目实作</a>
      <a href="/practice/" aria-current={active === 'practice' ? 'page' : undefined}>面试练习</a>
      <a href={blog + '/'} className="back"><span>回</span>博客 <ArrowUpRight size={15}/></a>
    </nav>
  </div></header>
}

export function RouteList({ progress, current }: { progress: Progress; current?: Unit }) {
  return <ol className="route">{progress.project.units.map(unit => {
    const { id, title, topic } = unit
    const Icon = icons[id]
    const done = progress.solved.includes(id)
    const tried = progress.tried.includes(id)
    const status = done ? '自测已答对' : tried ? '待自测' : progress.visited.includes(id) ? '已看' : ''
    return <li key={id}><a href={href(id)} aria-current={id === current?.id ? 'step' : undefined}>
      <span className="ordinal">{number(id)}</span>
      <span className={'tile ' + id}><Icon size={20}/></span>
      <span className="unit-name">{title}<small>{topic}
        {id !== 'challenge' && (tried || done) && (tried ? ' · 实验已动手' : ' · 实验待动手')}
        {id === 'challenge' && progress.independent !== undefined && ' · 上次独立答对 ' + progress.independent + ' / 3'}
      </small></span>
      {progress.review.includes(id) && <Bookmark size={15} className="amber" aria-label="待复习"/>}
      {status && <span className={done ? 'mint status' : 'status'}>{done && <CircleCheck size={14}/>}{status}</span>}
      <ChevronRight size={16} className="go"/>
    </a></li>
  })}</ol>
}

export function Meter({ progress }: { progress: Progress }) {
  const { units } = progress.project
  return <span className="meter"><span className="ticks" aria-hidden="true">{units.map(u =>
    <i key={u.id} className={progress.solved.includes(u.id) ? 'complete' : ''}/>)}</span>{progress.solved.length} / {units.length} 已答对</span>
}

function TryStream() {
  const [guess, choose] = useState('')
  const [connected, connect] = useState<boolean>()
  const result = connected ? streamAt(3, false) : streamAt(2, true)
  return <section className="trial">
    <div className="trial-top"><strong><FlaskConical size={17}/>断网后还记得吗？</strong><small>本地模拟</small></div>
    <p>最后一个字出现的瞬间断网。<br/>再问一次，AI 还知道代号吗？</p>
    <div className="chat">
      <span className="you">{greeting}</span>
      <span className="reply"><Cat/><span>{result.moment.text}</span></span>
      <small>{connected === undefined ? '正在接收…' : connected ? '已收到 [DONE]' : '连接已断开'}</small>
    </div>
    {connected === undefined ? <>
      <div className="predict">{['知道', '不知道', '还不能确定'].map(item =>
        <button key={item} aria-pressed={guess === item} onClick={() => choose(item)}>{item}</button>)}</div>
      <button className="outline full" onClick={() => connect(false)}><Unplug size={16}/>试着断一次网</button>
    </> : <div aria-live="polite" className="mini-result">
      {guess && <small>你的猜测 · {guess}</small>}
      <p>{connected ? '这次等到了结束标记，问答进入历史。' : '还得看保存规则。这里要等到 [DONE] 才会记住这一轮。'}</p>
      <strong>下一轮发送 {result.messages.length} 条消息</strong>
      {result.messages.map(text => <small key={text}>{text}</small>)}
      <button className="outline full" onClick={() => connect(!connected)}>{connected ? '再断一次网' : '对照正常结束'}</button>
    </div>}
    <a className="inline-link" href={href('stream') + '#explain'}>查看断流原理 <ArrowRight size={14}/></a>
  </section>
}

function ProgressFoot({ progress }: { progress: Progress }) {
  if (!progress.visited.length && !progress.tried.length && !progress.review.length) return null
  return <div className="progress-foot">
    <span>已看 {progress.visited.length} 节 · 已动手 {progress.tried.length} 节 · 待复习 {progress.review.length} 节</span>
    <button onClick={progress.reset}><RefreshCcw size={13}/>清除进度</button>
  </div>
}

function ProjectCard({ progress }: { progress: Progress }) {
  const { project, resume } = progress
  const first = project === chat
  return <section className={'project-card ' + project.key} aria-label={project.title}>
    <div className="card-art">
      <div className="card-meta">
        <span>{first ? '对话体验' : '知识库问答'} · {project.units.length} 节</span>
        {progress.visited.length > 0 && <Meter progress={progress}/>}
        {first && progress.independent !== undefined && <small>上次独立答对 {progress.independent} / 3</small>}
      </div>
      {first ? <NightDesk/> : <NightLibrary/>}
    </div>
    <h2><a href={project.overview}>{project.title}</a></h2>
    <p>{first ? '从输入框搭起面试教练，处理断流、保存失败和多窗口冲突。' : '让阿橘查阅图书馆指南，点一下回答中的引用，就能核对原文。'}</p>
    <div className="card-actions">
      <a className="card-link" href={project.overview}>查看课程 <ArrowRight size={16}/></a>
      <a className="quiet" href={href(resume ?? project.units[0].id)}>{!progress.visited.length
        ? first ? '开始学习' : '从第一节开始' : resume ? '接着做第 ' + Number(number(resume)) + ' 节' : '重新练习'}</a>
    </div>
    <ProgressFoot progress={progress}/>
  </section>
}

function Home({ first }: { first: Progress }) {
  const second = useProgress(library)
  const current = [first, second].filter(p => p.visited.length && p.resume)
    .sort((a, b) => (b.lastStudied ?? 0) - (a.lastStudied ?? 0))[0]
  const next = current?.project.units.find(u => u.id === current.resume)
  return <div id="courses" className="library-home">
    <header>
      <div className="kicker"><span className="signal"/>AI 应用开发</div>
      <h1>你想做出什么？</h1>
      <p>选一个项目，从零开始。每一节都能试用新版本，下载完整源码。</p>
      {next && <a className="resume-project" href={href(next.id)}>
        继续学习 · {current.project.short} · 第 {Number(number(next.id))} 节 · {next.title}<ArrowRight size={16}/>
      </a>}
    </header>
    <Daily/>
    <div className="project-grid">
      <ProjectCard progress={first}/><ProjectCard progress={second}/>
    </div>
    <section className="concept-shelf">
      <h2>{coachOverview.title}</h2>
      <a href={coachOverview.path}><span><GitMerge size={18}/>从抽题到补答</span>沿同一道 React 题走五节课，亲手实现三个关键函数。<ArrowRight size={17}/></a>
      <a href={coachUnits[2].path}><span><FileSearch size={18}/>{coachUnits[2].title}</span>先给回答打分，再看本机模型的三份记录。<ArrowRight size={17}/></a>
    </section>
    <section className="concept-shelf">
      <h2>流式聊天 · 从输入到显示</h2>
      <a href={inputs[0].path}><span><FileSearch size={18}/>模型拿到了什么</span>三节短课，复查追问、简历抽取和代码审查。<ArrowRight size={17}/></a>
      <a href={markdownUnits[0].path}><span><GitMerge size={18}/>流式 Markdown</span>三次实验，改变切点、链接和结束时机。<ArrowRight size={17}/></a>
    </section>
    <section className="concept-shelf">
      <h2>进阶实测 · 检索改进有用吗？</h2>
      <a href={filterPath}><span><FileSearch size={18}/>01 阈值会删掉什么</span>用同一条规则，检查两种相反的错误。<ArrowRight size={17}/></a>
      <a href={rankingPath}><span><GitMerge size={18}/>02 同一批候选，换个顺序</span>跟着一段证据，从第 3 到第 1，再到第 4。<ArrowRight size={17}/></a>
    </section>
    <section className="concept-shelf">
      <h2>读懂一个概念</h2>
      {concepts.map(c => <a key={c.id} href={c.path}>
        <span><BookOpen size={18}/>{c.title}</span>{c.question}<ArrowRight size={17}/>
      </a>)}
    </section>
    <section className="try-both">
      <h2>先动手试试</h2>
      <div className="project-grid"><TryStream/><SourceTrial/></div>
    </section>
  </div>
}

function Overview({ progress }: { progress: Progress }) {
  const { resume, project } = progress
  const first = project === chat
  const action = !progress.visited.length ? '开始学习' : resume ? '继续学习 · ' + number(resume) : '重新练习'
  return <>
    <section className="hero overview">
      <div>
        <div className="kicker"><span className="signal"/>交互课程 <i/> AI 应用开发</div>
        <h1>{first ? <>做一个可靠的 <em>AI 对话框</em></> : <>做一个能核对出处的 <em>AI 助手</em></>}</h1>
        <p>{first ? <>从一个输入框开始，做出自己的 AI 面试教练。<br/>每一节都能试用新版本，带走可以运行的完整代码。</> :
          <>从一份图书馆指南开始，做一个会找资料、标出处、<br/>在证据不足时能说明原因的问答助手。</>}</p>
        <div className="actions">
          <a className="primary" href={href(resume ?? project.units[0].id)}>{action} <ArrowRight size={18}/></a>
          {first ? <a className="subtle" href="/labs/"><FlaskConical size={18}/>单独做实验</a> :
            <a className="subtle" href={project.overview + '#demo'}>先试成品</a>}
        </div>
      </div>
      <section className="prep"><strong>开始之前</strong>
        <p>会读一点 JavaScript 就够了。五个版本都可以在浏览器里练习，无需安装环境或配置模型密钥。</p>
        <p>{first ? '每节都在同一份 HTML 上继续改。下载任一版，用浏览器打开就能试，最后再看怎样接上自己的模型服务。' :
          '可以直接从这门课开始。检索和引用都在本地运行，回答用规则模拟。每一节的 HTML 都可以下载后离线打开。'}</p>
      </section>
    </section>
    <div className="columns" id="route">
      <section><div className="section-heading"><h2>{first ? '从零搭建对话框' : '从原文到回答'}</h2><Meter progress={progress}/></div>
        <div className="section-note">{first ? '5 个可运行版本 · 4 个配套实验 · 1 次成品验收' : '5 个可运行版本 · 2 个配套实验 · 3 种验收场景'}</div>
        <RouteList progress={progress}/>
        <ProgressFoot progress={progress}/>
      </section>
      <section className="prep goals"><h3>学完可以自查</h3>
        {project.units.map(u => <p key={u.id}><Check size={16}/>{u.goal}</p>)}
      </section>
    </div>
  </>
}

function Gallery() {
  return <section className="gallery">
    <div className="kicker"><span className="signal"/>AI 应用开发</div>
    <h1>实验室</h1>
    <p>选一个问题直接动手。每次都可以重置，所有操作只在本地运行。</p>
    {projects.map(project => <section key={project.key} className="lab-group">
    <h2>{project.title}</h2>
    <div className="grid">{labs.filter(u => project.units.some(unit => unit.id === u.id)).map(u => {
      const Icon = icons[u.id]
      return <a key={u.id} href={labHref(u.id)}>
        <span className={'tile ' + u.id}><Icon size={22}/></span><span>{u.topic}</span>
        <h3>{u.labTitle}</h3><p>{u.goal}</p>
        <span className="inline-link">进入实验 <ArrowRight size={16}/></span>
      </a>
    })}</div></section>)}
  </section>
}

export function Frame({ lab = false, reading = false, project, children, active }: {
  lab?: boolean; reading?: boolean; project?: Project; children: ReactNode; active?: string
}) {
  useEffect(() => {
    document.getElementById('root')?.setAttribute('data-ready', '')
    const target = document.getElementById(location.hash.slice(1))
    if (target && location.hash) {
      const extra = target.closest('details')
      if (extra) extra.open = true
      target.scrollIntoView()
    }
  }, [])
  return <>
    <Header lab={lab} reading={reading} active={active}/>
    <main className="wrap">
      <noscript>启用 JavaScript 后可操作实验和保存进度，讲解可直接阅读。</noscript>
      {children}
    </main>
    <footer className="wrap">
      {reading ? <a href="/"><BookOpen size={14}/>回到学习站首页</a> : <span><Monitor size={14}/>课程进度仅保存在当前浏览器</span>}
      {project === library ? <a href={blog + '/posts/ai/rag-knowledge-base/'}>RAG · 检索增强生成 <ArrowUpRight size={14}/></a> :
        <a href={blog + '/projects/#project-interview-coach'}>面试教练项目 <ArrowUpRight size={14}/></a>}
    </footer>
  </>
}

export function App({ path, project, unit, lab, Lesson, lookup, demo }: {
  path: string; project?: Project; unit?: Unit; lab: boolean; Lesson?: ComponentType<LessonProps>; lookup?: ReactNode; demo?: ReactNode
}) {
  const progress = useProgress(project, unit?.id, lab)
  return <Frame lab={lab} project={project}>
    {progress.temporary && <p role="status">浏览器存储不可用。进度只在当前页面保留。</p>}
    {unit && Lesson ? <Lesson unit={unit} lab={lab} progress={progress} lookup={lookup}/> :
      !paths.includes(path) ? <p>找不到这一页。<a href="/">返回首页</a></p> :
      lab ? <Gallery/> : path === '/' ? <Home first={progress}/> : <Overview progress={progress}/>}
    {demo}
  </Frame>
}
