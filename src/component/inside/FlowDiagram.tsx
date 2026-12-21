import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, Boxes, Heart, Monitor, Server, X } from 'lucide-react'
import CatFace from '../CatFace'
import type { Manuscript } from './manuscriptData'
import type { SiteRun } from './useSiteFlow'
import s from './FlowDiagram.module.css'

export type Packet = 'html' | 'json' | 'question' | 'answer'

type Props = {
  draft: Manuscript
  likes: number[]
  flow?: SiteRun
  inspect?: (packet: Packet) => void
}

function Stop() {
  return <i className={s.stop} aria-hidden><X size={12} strokeWidth={3}/></i>
}

const building: Record<string, string> = {
  anchors: '生成章节链接', tables: '处理表格', lazy: '按页拆包', ci: '分别打包',
  components: '本机或 GitHub Actions', highlight: '代码已上色', hydrate: '生成 HTML', assets: '优化加载', parse: '提取章节',
}

export default function FlowDiagram({ draft, likes, flow, inspect }: Props) {
  const { phase, lab, off, ready, action, replay, frame, waiting, reviewing } = flow ?? {}
  const cue = frame?.id
  const extracting = flow?.active === 'parse'
  const blocked = action === 'blocked'
  const local = action === 'liked'
  const { key, state } = useLocation()
  const insideVisit = typeof state?.insideVisit === 'string' ? state.insideVisit : key
  const js = off !== 'js' && cue !== 'cat'
  const asking = phase === 'ask' && !ready && !waiting
  const received = asking && off !== 'api' && (!cue || cue === 'stream' || cue === 'transport')
  const publish = phase === 'publish'
  const old = off === 'build'
  const label = lab || draft.revision ? ' · v' + (draft.revision + 1) : ''
  const request = off === 'api' && asking
  const evidence = flow?.evidence
  const matched = evidence && asking && !request && !evidence.mine
  const chapter = matched ? '§' + evidence.ranking[0].chapter.section + ' ' + evidence.item.label : draft.title
  const htmlPending = cue === 'components' || cue === 'highlight'
  const jsonPending = frame && publish && cue !== 'parse'
  const excerpt = off === 'model' && asking
  const preview = publish && !lab
  const pending = waiting || ready
  const motion = reviewing ? 'still' : cue ?? (
    action === 'published' ? 'published' : local ? 'like' : blocked ? 'blocked'
      : action || lab || flow?.completed ? 'still' : phase
  )

  function browserStatus() {
    if (preview) return '你的设备'
    if (off === 'js') return <><Stop/>JS 未运行</>
    if (local) return '本地点赞 +1'
    if (request) return frame ? '正在提问' : '未收到回复'
    if (received) return '逐段显示'
    if (asking) return '等待回答'
    if (cue === 'cat') return '先读静态正文'
    if (flow?.active === 'compiler') return '编译代码实验'
    if (cue === 'filters') return '切换页面'
    return 'React 接管交互'
  }

  function serviceStatus() {
    if (off === 'api') return request && blocked ? '停在 API 入口' : '无法接收请求'
    if (cue === 'bm25') return '查找原文'
    if (excerpt) return cue === 'qwen' ? '跳过模型' : '只返回原文'
    if (pending) return '等待提问'
    if (cue === 'qwen') return '生成讲解'
    if (received && frame) return '发送回复'
    if (asking) return '检索与生成'
    return phase === 'read' ? '无需问答服务' : '远端 · Node.js'
  }

  function buildStatus() {
    if (action === 'published') return '新稿已发布 · 网页和资料已更新'
    if (old) return <>{blocked ? '新稿未能构建' : '构建已暂停'} <Stop/></>
    if (action === 'resumed') return '构建已恢复 · 待发布'
    if (phase && !publish) return '发布时已构建'
    const task = cue && (building[flow?.active ?? ''] ?? building[cue])
    return '构建时 · ' + (task ?? '本地或 GitHub Actions')
  }

  function packet(id: Packet, name: string) {
    return inspect ? <button type="button" aria-haspopup="dialog" aria-current={id === 'json' && extracting ? 'step' : undefined}
      onClick={() => inspect(id)}>{name}</button> : <span>{name}</span>
  }
  const html = old ? '旧网页' : phase === 'read' && js ? 'HTML + JS' : label ? 'HTML' : '静态站 · HTML'
  const json = extracting ? 'parse5 → JSON' : (old ? '旧资料' : label ? 'JSON' : '章节库 · JSON') + label
  return <div className={s.diagram} data-phase={phase} data-off={off} data-cue={flow?.active === 'ci' ? 'ci' : cue}
    data-lab={lab || undefined} data-blocked={blocked || undefined} data-motion={motion} data-target={flow?.wire.port}
    aria-label="博客数据流" role="group">
    <div key={'build-' + replay} className={s.build} data-port="build"><Boxes size={17} aria-hidden/>{buildStatus()}</div>
    <div className={s.fork}>
      <svg key={replay} viewBox="0 0 400 50" preserveAspectRatio="none" aria-hidden>
        {['M200 0 V5 Q200 14 191 14 H85 Q76 14 76 23 V50', 'M200 0 V5 Q200 14 209 14 H315 Q324 14 324 23 V50'].map(d =>
          <g key={d}><path d={d}/><path d={d} pathLength="1"/></g>)}
      </svg>
      <div>{htmlPending ? <span>待生成</span> : packet('html', html + label)}</div>
      <div>{jsonPending ? <span>待提取</span> : packet('json', json)}</div>
    </div>
    <div className={s.reader}>
      <div className={s.screen} data-port="browser">
        <strong>{preview ? '等待访问' : draft.title}</strong>
        {preview ? <div className={s.standby}/> : received ? <div key={replay} className={s.reply}>
          {excerpt ? <span>原文摘录</span> : evidence?.item.preview.map(part => <span key={part}>{part}</span>)}
        </div> : <div key={replay} className={s.cats}>{likes.map((count, i) =>
          <span key={i} role="img" aria-label={`${i ? '芝麻' : '阿橘'} ${js ? count : 0} 赞`}>
            <svg viewBox="0 0 64 64" width="20" height="20" aria-hidden><CatFace hovered={js && !!count}/></svg>
            <Heart size={11} fill={js && count ? 'currentColor' : 'none'}/>{js ? count : 0}
          </span>)}</div>}
      </div>
      <b><Monitor size={15}/>浏览器{!lab && <ArrowUpRight size={13}/>}</b>
      <small>{browserStatus()}</small>
      {!lab && <Link state={{ insideVisit }} to="?journey=article" aria-label="跟着原稿生成读者的网页"/>}
    </div>
    {phase && phase !== 'ask' && js ? <div className={s.quiet}>{phase === 'read' ? '未提问' : null}</div>
      : <div className={s.wires} data-pending={pending || undefined}>
      <div className={s.request}>
        <span>{!js || waiting ? '未发出' : asking && evidence ? packet('question', evidence.short) : ready ? '待重发' : '问题'}</span>
        <i key={replay}/>{request && <Stop/>}
      </div>
      <div className={s.response}>
        <i key={replay}/><span>{pending ? '未返回' : request || !js ? '无回复' : received ? packet('answer', excerpt ? '摘录' : 'SSE') : asking ? '等待中' : '回答'}</span>
      </div>
    </div>}
    <div className={s.service}>
      <div className={s.archive} data-port="server">
        <strong>{jsonPending ? '等待章节' : chapter}</strong>
        <div key={replay}>{jsonPending ? '暂未提取' : off === 'api' ? '服务已关闭' : excerpt ? <>BM25 <Stop/> 千问</>
          : cue === 'bm25' ? 'BM25' : asking ? 'BM25 → 千问' : '阿橘的资料'}</div>
        {excerpt && <svg className={s.bypass} viewBox="0 0 31 10" aria-hidden>
          <path d="M29 1 Q29 6 23 6 H2 M6 2 L2 6 6 10"/>
          <path d="M29 1 Q29 6 23 6 H2" pathLength="1"/>
        </svg>}
      </div>
      <b><Server size={15}/>服务端{!lab && <ArrowUpRight size={13}/>}</b>
      <small>{serviceStatus()}</small>
      {!lab && <Link state={{ insideVisit }} to="?journey=answer" aria-label="看阿橘如何查阅文章资料"/>}
    </div>
  </div>
}
