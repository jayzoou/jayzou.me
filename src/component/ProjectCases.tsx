import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sessionCommit } from '../../shared/ai/sessionCommit'
import { getArticle } from '../content/catalog'
import { askPath } from '../lib/pageRoutes'
import { publicQuestion, publicReply, publicText } from '../lib/ai/publicReply'
import { useHydrated } from '../lib/useHydrated'
import s from './Projects.module.css'

// Remember the choice for this history entry, without a navigation (which
// would scroll the document back to the case heading on every comparison).
const comparisons = new Map<string, boolean>()

function useComparison(visit: string) {
  const [second, setSecond] = useState(() => comparisons.get(visit) ?? false)
  function select(value: boolean) {
    comparisons.set(visit, value)
    if (comparisons.size > 32) comparisons.delete(comparisons.keys().next().value!)
    setSecond(value)
  }
  return [second, select] as const
}

function Compare({ label, options, second, select }: {
  label: string
  options: [string, string]
  second: boolean
  select: (value: boolean) => void
}) {
  const ready = useHydrated()
  return <div className={s.compare} role="group" aria-label={label}>
    {options.map((option, i) => <button type="button" key={option} disabled={!ready}
      aria-pressed={second === (i === 1)} onClick={() => select(i === 1)}>{option}</button>)}
  </div>
}

// Only the first question was recorded. Its corpus and scores predate the current index.
const search = publicReply.events.map(item => item.event).find(event => event.stage === 'search')
const source = search && getArticle(search.paths[0])
const models = publicReply.events.filter(item => item.event.stage === 'model').length

export function ReplyCase({ visit, origin }: { visit: string; origin: { fromProject: string; projectVisit: string } }) {
  const [explain, setExplain] = useComparison(visit)
  return <>
    <div>
      <Compare label="对照两种提问" options={['找文章', '问原因']} second={explain} select={setExplain} />
      <div aria-live="polite" aria-atomic="true">
        {explain ? <>
          <p className={s.caption}>换个问法 · 流程示例</p>
          <p className={s.question}>问图书馆周日几点关门，为什么答成了周六的时间？</p>
          <p>读者想知道出错的原因。阿橘先查文章，再把相关片段交给模型讲解。</p>
          <Link to="/ask/?lesson=rag#explore=reply">去问阿橘，观察检索过程 →</Link>
        </> : <>
          <p className={s.caption}>本地实录 · 2026-12-18 · 生成服务关闭</p>
          <p className={s.question}>{publicQuestion}</p>
          <p>{publicText}</p>
          {source && <Link to={source.path + '/'} state={origin}>核对原文 · {source.title} →</Link>}
        </>}
      </div>
    </div>
    <div>
      {explain ? <>
        <strong>有出处，还得核对是哪一天。</strong>
        <p>检索可能只找到了周六那一段。我保留原文摘录，方便读者对照。模型不可用时，也能直接读到查回的片段。</p>
        <Link to="/inside/?journey=answer">去幕后换个问题 →</Link>
      </> : <>
        <strong>命中 {search?.paths.length} 篇 · 调用模型 {models} 次</strong>
        <p>只想找文章时，我让阿橘直接返回索引里的标题和链接。即使模型在线，也省去一次生成。</p>
        <p>这次 BM25 检索查了当时的 {search?.ranking?.scanned} 篇内容，推荐文章的标题和正文都包含 RAG。没有匹配就提示换词。</p>
        <Link to={askPath} state={{ askLookup: true }}>问阿橘，为什么换个语序会多调一次模型？ →</Link>
      </>}
    </div>
  </>
}

export function CoachCase({ visit }: { visit: string }) {
  const [stopped, setStopped] = useComparison(visit)
  const [refreshed, setRefreshed] = useComparison(visit + ':refresh')
  const ready = useHydrated()
  const finish = stopped ? '提交前停止' : '回执丢失'
  const { committed } = sessionCommit({ finish, lock: true, stage: 3 })
  const result = committed ? '已找回回复' : '未找到新回复'
  return <>
    <div>
      <Compare label="选择中断时机" options={['回执丢失', '提交前停止']} second={stopped} select={setStopped} />
      <div aria-live="polite" aria-atomic="true">
        <p className={s.caption}>本地模拟 · {refreshed ? '刷新后，' + result : '已出字，保存未确认'}</p>
        <p className={s.question}>{refreshed && !committed ? '只剩之前的对话' : '教练说「你怎么验证这次优化有效？」'}</p>
      </div>
      <button type="button" className={s.refresh} disabled={!ready} onClick={() => setRefreshed(!refreshed)}>
        {refreshed ? '回到刷新前' : '模拟刷新'} ↻
      </button>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <strong>{committed ? '回复存好了，确认消息没送到。' : '点了停止，这条回复没存下来。'}</strong>
      <p>{committed ? '我让页面重新读取会话。服务器里已经有这条回复，直接显示就好，重发反而可能多问一遍。'
        : '我把屏幕上刚出现的文字和已保存的对话分开。刷新后，教练也不会把这段没说完的话带进下一轮。'}</p>
    </div>
  </>
}

export function WorkflowCase({ visit }: { visit: string }) {
  const [ending, setEnding] = useComparison(visit)
  return <>
    <div>
      <Compare label="选择验收时机" options={['逐帧检查', '只看结束时']} second={ending} select={setEnding} />
      <p className={s.caption}>WebKit · 320 px 模拟视口 · 实测记录</p>
      <div aria-live="polite" aria-atomic="true">
        <table className={s.readings} aria-label="话题空间页面宽度">
          <thead><tr><th scope="col">{ending ? '结束时宽度' : '最大宽度'}</th><th scope="col">修复前</th><th scope="col">修复后</th></tr></thead>
          <tbody><tr><th scope="row">页面</th><td>{ending ? 320 : 322} px</td><td>320 px</td></tr></tbody>
        </table>
        <p>{ending ? '两版都刚好放得下。只验收最后一帧，旧版也能通过。' : '点「模型训练」时，右侧光环短暂越过屏幕边缘，页面多出 2 px。'}</p>
      </div>
    </div>
    <div>
      <strong>我关心的是整段动画能否放进屏幕。</strong>
      <p>改话题空间时，Codex 逐帧测了页面宽度。光环从 1.6 倍缩回原位，溢出也随之消失。</p>
      <p>保留动画，把手机端的起始倍率改为 1.18，旋转从 22° 减到 14°。再点同一话题，宽度全程没超标。</p>
    </div>
  </>
}

export function MigrationCase() {
  return <>
    <div>
      <p className={s.caption}>本站迁移实测 · 同一批 35 页</p>
      <table className={s.readings} aria-label="SidePages 迁移前后">
        <thead><tr><th scope="col">SidePages</th><th scope="col">1.0.1</th><th scope="col">1.1.0</th></tr></thead>
        <tbody>
          <tr><th scope="row">临时 TSX</th><td>35 份</td><td>0 份</td></tr>
          <tr><th scope="row">构建中位数</th><td>14.60 s</td><td>13.22 s</td></tr>
        </tbody>
      </table>
      <p>本机交替构建 5 轮，耗时区间重叠，不能保证每次都更快。</p>
    </div>
    <div>
      <strong>35 页网址不变，正文逐字节一致。</strong>
      <p>我让 SidePages 直接扫描 MDX 原稿，沿用 Vite 编译流程，每篇省去一个临时入口。</p>
      <p>对照路由和正文后，又在本地发了 302 次请求，检查旧链接跳转、末尾缺斜杠的地址和 404。</p>
    </div>
  </>
}
