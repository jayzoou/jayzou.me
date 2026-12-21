import { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import type { SiteId, SiteResult } from '../../../shared/ai/siteTool'
import { guidePresets } from '../../../shared/explore/guide'
import { exploreSite, site } from '../../../shared/explore/site'
import { ExploreActive, ExploreEntry, type Destination } from '../../lib/explore/entry'
import styles from './SiteCard.module.css'

const icons: Record<SiteId, string> = {
  overview: '◇', 'interactive-cat': '◎', 'skill-connections': '◇', stream: '✦',
  navigation: '↗', rag: '⌕', agent: '⌘', input: '↵', article: '¶',
}
const questions: Partial<Record<SiteId, string>> = {
  'interactive-cat': '为什么这只猫一直盯着我？',
  'skill-connections': '技能图谱是怎么画出来的？',
}

export default function SiteCard({ result }: { result: SiteResult }) {
  const open = useContext(ExploreEntry)
  const active = useContext(ExploreActive)
  const [pending, confirm] = useState<{ button: HTMLButtonElement; destination: Destination }>()
  const { topic, action } = result
  const entry = site[topic]
  const target = entry.target
  const overview = topic === 'overview'
  const guide = action === 'guide'
  const goal = topic === 'stream' ? guidePresets['AI 工程']
    : entry.lessons.length ? '探索' + entry.title : guidePresets['交互实验']
  const related = exploreSite({ topic, action }).related.filter(id => result.related.includes(id))

  function launch(button: HTMLButtonElement, destination: Destination) {
    if (active) confirm({ button, destination })
    else open(button, undefined, destination)
  }

  function row(id: SiteId, primary = false) {
    const { target, title, question, explanation, tryIt, files } = site[id]
    const icon = <span aria-hidden="true">{icons[id]}</span>
    const label = primary ? '打开' + title + (target.kind === 'article' ? '' : '实验') : questions[id] ?? question
    if (target.kind === 'knowledge') return <details key={id} open={primary}>
      <summary>{icon}{questions[id] ?? question}</summary>
      <p>{explanation}</p>
      <p>{tryIt}</p>
      <small>{files.join(' · ')}</small>
    </details>
    return <button key={id} type="button" onClick={event => launch(event.currentTarget, target)}>
      {icon}{label}<span aria-hidden="true">→</span>
    </button>
  }

  const observe = target.kind === 'feature' || target.kind === 'trace'
    ? <button type="button" onClick={event => launch(event.currentTarget, { kind: 'observe', target })}>
      <span aria-hidden="true">◎</span>{target.kind === 'feature' ? '定位' + entry.title + '原件' : '观察本轮对话'}
      <span aria-hidden="true">→</span>
    </button> : null

  const tour = <button type="button" onClick={event => launch(event.currentTarget, { kind: 'guide', goal })}>
    预览主题导览 <span aria-hidden="true">→</span>
  </button>
  const primary = guide ? tour : action === 'locate' && observe ? observe
    : overview || action === 'related' ? related[0] && row(related[0]) : row(topic, true)
  const rest = overview || action === 'related' ? related.slice(1) : related

  return <section className={'ai-card ' + styles.card} aria-label="站点探索">
    <strong>{guide ? '一起探索 · ' + entry.title : overview
      ? action === 'related' ? '还可以探索这些主题' : '你想从哪里开始？'
      : entry.title}</strong>
    {guide && <p>路线可编辑，确认后才开始。</p>}
    <div className={styles.rows}>{primary}</div>
    <details className={styles.more} data-reading={topic + action}>
      <summary>更多探索</summary>
      <div className={styles.rows}>
        {overview && !active && <Link to="/inside/?spot=stream">本站幕后 · 这个博客是怎么做的？ →</Link>}
        {!overview && (guide || action === 'related' || (action === 'locate' && observe)) && row(topic, true)}
        {topic === 'input' && <button type="button" onClick={() => document.getElementById('chat-input')?.focus()}>
          <span aria-hidden="true">◎</span>定位提问框<span aria-hidden="true">→</span>
        </button>}
        {action !== 'locate' && observe}
        {!overview && <small>{action === 'related' ? '推荐关联主题' : '接着探索'}</small>}
        {rest.map(id => row(id))}
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={event => launch(event.currentTarget, { kind: 'list' })}>自己逛逛</button>
      </div>
    </details>
    {active && pending && <div role="group" aria-label="切换探索">
      <p>切换会结束当前实验或导览。要继续吗？</p>
      <div className={styles.actions}>
        <button type="button" onClick={() => { confirm(undefined); pending.button.focus() }}>取消</button>
        <button type="button" onClick={() => {
          confirm(undefined)
          open(pending.button, undefined, pending.destination)
        }}>确认切换</button>
      </div>
    </div>}
  </section>
}
