import { useLayoutEffect, useRef } from 'react'
import { Heart, RotateCcw, X } from 'lucide-react'
import type { Manuscript } from './manuscriptData'
import { faults, type Fault, type SiteRun } from './useSiteFlow'
import s from './CapabilityLab.module.css'

const guides = {
  publish: ['build', '发布不出去，旧文章还在吗？', '点「新构建」暂停构建，再改个标题试试。'],
  read: ['js', '没有 JS，还能读文章吗？', '点「浏览器 JS」，再试着给阿橘点赞。'],
  ask: ['model', '没有千问，还能找到原文吗？', '点「千问」关闭模型，再问一次刚才的问题。'],
} as const

const results: Record<Fault, [string, string, string]> = {
  build: ['文章可读', '新稿被拦', '新稿上线'],
  js: ['正文可读', '无法点赞', '可以点赞'],
  api: ['本地可用', '请求中断', '收到回复'],
  model: ['找到原文', '没有讲解', '生成讲解'],
}

type Controls = { flow: SiteRun; draft: Manuscript; likes: number[] }

export function Switches({ flow, draft, likes }: Controls) {
  return <div className={s.choices} role="group" aria-label="选择要关闭的能力">
    {faults.map(([id, name]) => {
      const selected = id === flow.off && !flow.reviewing
      const suggested = !flow.off && !flow.action && !flow.busy && guides[flow.phase][0] === id
      return <button key={id} aria-label={name} aria-pressed={selected} data-suggested={suggested || undefined}
        aria-description={suggested ? '建议先关闭这一项' : undefined}
        onClick={() => selected ? flow.restore(draft, likes) : flow.select(id, draft.title)}>{name}</button>
    })}
  </div>
}

function message({ flow, draft, likes }: Controls): [string, string] {
  const { phase, off, action, frame, title, before, reviewing, comparing } = flow
  const { query, item: q } = flow.evidence
  const version = draft.revision + 1
  if (frame) {
    if (off === 'api') return [query, '问题正从浏览器发往问答服务…']
    if (off === 'model' && frame.id === 'qwen') return [query, '千问已停用，保留 BM25 找到的原文。']
    if (off === 'model' && frame.id === 'stream') return [query, '服务端把原文摘录传回浏览器。']
    return [query, frame.text]
  }
  if (comparing && before) {
    if (reviewing) {
      if (off === 'build') return ['发布被拦下 · 仍是 v' + version, '网页和章节库都保留《' + draft.title + '》。']
      if (off === 'js') return ['点了赞，数字没变', '正文仍能读，赞数停在静态 HTML 里的 0。']
      return [query, off === 'api' ? '无法连接问答服务，问题停在 API 入口。' : flow.evidence.excerpt]
    }
    if (before.fault === 'build') return ['已发布 v' + version, '网页和章节库同步更新为《' + draft.title + '》。']
    if (before.fault === 'js') return ['点赞成功 · 只在浏览器里更新', before.likes[0]
      ? '找回之前的 ' + before.likes[0] + ' 赞，再点一次变成了 ' + likes[0] + ' 赞。'
      : '阿橘从 0 赞变成了 ' + likes[0] + ' 赞。']
    return [query, '重发成功 · ' + q.hint]
  }
  if (off === 'build' || action === 'resumed') {
    if (action === 'blocked') return ['发布被拦下 · 仍是 v' + version, '网页和章节库都保留上一版。恢复后再点发布。']
    const pending = title?.trim() && title.trim() !== draft.title
    return [off ? '新构建已暂停' : '构建已恢复 · 等待发布',
      !pending ? '换一个新标题再发布。' : off ? '改标题再发布，看看网页和章节库能不能更新。' : '再次发布，看看两份资料能不能一起更新。']
  }
  if (off === 'js') return [action === 'blocked' ? '点赞没生效 · JS 未运行' : '正文还在，试试点赞', '“' + draft.body + '”' + (action === 'blocked' ? '。恢复 JS 后再点一次。' : '')]
  if (action === 'liked') return ['点赞成功 · 只在浏览器里更新', '这里显示 ' + likes[0] + ' 个赞。' + (off === 'api' ? '问答服务仍然不可用。' : '没有向服务端发送点赞数。')]
  if (action === 'published') return ['已发布 v' + version, '网页和章节库已同步。问问阿橘，看它读到了哪一版。']
  if (action === 'restored') return ['JS 已恢复 · 按钮可以用了', likes[0]
    ? '已找回之前的 ' + likes[0] + ' 赞。再点一次试试。' : '再点一次赞，看看浏览器里的数字。']
  if (action === 'retry') return [before ? '已恢复 · 等待重发' : '已恢复 · 等待提问', query]
  if (action === 'blocked') return [query, off === 'api' ? '无法连接问答服务。问题停在 API 入口，试试点赞。' : 'BM25 找到' + flow.evidence.excerpt]
  if (off === 'model' || off === 'api') return [off === 'model' ? '千问已关闭 · 尚未提问' : '问答服务已关闭 · 尚未提问',
    query]
  if (action === 'answered') return [query, q.hint]
  const [, heading, detail] = guides[phase]
  return [heading, detail]
}

export default function CapabilityLab({ flow, draft, save, likes, like, close }: Controls & {
  save: (draft: Manuscript) => void; like: () => void; close: () => void
}) {
  const { off, title, action, ready, comparing, before, busy, reviewing } = flow
  const js = off !== 'js'
  const retry = js && (action === 'blocked' || action === 'answered')
  const askLabel = busy ? '正在提问…' : ready && before ? '重发刚才的问题'
    : flow.waiting ? '发出问题' : retry ? '再问一次' : '问阿橘'
  const editing = !comparing && title !== undefined && (action === 'resumed' || off === 'build')
  const pending = title?.trim() && title.trim() !== draft.title
  const next = useRef<HTMLButtonElement>(null)
  const publish = useRef<HTMLButtonElement>(null)
  const compare = useRef<HTMLButtonElement>(null)
  const likeButton = useRef<HTMLButtonElement>(null)
  const result = comparing && before && results[before.fault]
  const [heading, detail] = message({ flow, draft, likes })
  useLayoutEffect(() => {
    if (comparing && !reviewing) compare.current?.focus({ preventScroll: true })
    else if (action === 'resumed') publish.current?.focus({ preventScroll: true })
    else if (action === 'restored') likeButton.current?.focus({ preventScroll: true })
    else if (!comparing && (action === 'retry' || action === 'published')) next.current?.focus({ preventScroll: true })
  }, [action, comparing, reviewing])

  return <div className={s.lab}>
    <div className={s.message} role="status" data-fault={!!off && action !== 'liked'}>
      <b>{heading}</b>
      <p>{detail}</p>
    </div>
    {comparing && before ? <div className={s.compare} role="group" aria-label="对比这次实验">
        <button aria-pressed={!!reviewing} onClick={() => flow.review(true)}>恢复前</button>
        <button ref={compare} aria-pressed={!reviewing} onClick={() => flow.review(false)}>恢复后</button>
        <button onClick={flow.finish}>结束对比</button>
      </div> : editing ? <form onSubmit={e => {
      e.preventDefault()
      if (!pending) return
      e.currentTarget.querySelector('input')?.blur()
      if (off === 'build') return flow.act('publish', 'blocked')
      save({ ...draft, title: title.trim(), revision: draft.revision + 1 })
      flow.act('publish', 'published')
    }}>
      <label>新稿<input aria-label="新稿标题" enterKeyHint="go" value={title} maxLength={20} onChange={e => flow.write(e.target.value)}/></label>
      <button ref={publish} disabled={!pending}>发布修改</button>
    </form> : <div className={s.actions}>
      <button ref={likeButton} disabled={busy} data-primary={!js || action === 'restored'} onClick={() => {
        if (js) like()
        flow.act('read', js ? 'liked' : 'blocked')
      }}><Heart size={15}/>{!js ? '试试点赞' : '点赞 ' + likes[0]}</button>
      <button ref={next} disabled={!js} aria-disabled={busy} data-primary={ready || flow.waiting} onClick={() => { if (!busy) flow.ask() }}>
        {askLabel}
      </button>
    </div>}
    <div className={s.row}>
      {result ? <p className={s.lesson}>
        <span>✓ {result[0]}</span><span data-failed={reviewing}>{reviewing ? '× ' + result[1] : '✓ ' + result[2]}</span>
      </p> : <>
        <small>本地模拟</small>
        <button disabled={!off || busy} onClick={() => flow.restore(draft, likes)}><RotateCcw size={14}/>全部恢复</button>
      </>}
      <button onClick={close}><X size={15}/>退出实验</button>
    </div>
  </div>
}
