import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { skillDirections } from '../../content/skillDirections'
import { getSkillDestination, getSkillSelection, skillTopics, type SkillTopic } from '../../content/skills'
import SkillCanvas from './SkillCanvas'
import styles from './SkillMap.module.css'

function SkillArticleLink({ topic }: { topic: SkillTopic }) {
  const destination = getSkillDestination(topic)
  return destination && <Link className={styles.articleLink} to={destination.path}>
    <span>{destination.action} · {destination.label}</span><span aria-hidden="true">→</span>
  </Link>
}

function SkillList() {
  return <div className={styles.list} aria-label="技能列表">
    {skillDirections.map(direction => <section key={direction.id} className={styles.listGroup} data-direction={direction.id}>
      <h2>{direction.label}</h2>
      <ul>
        {skillTopics[direction.id].map(topic => <li key={topic.id}>
          <h3>{topic.label}</h3>
          <p>{topic.description}</p>
          <SkillArticleLink topic={topic} />
        </li>)}
      </ul>
    </section>)}
  </div>
}

export default function SkillMapPage() {
  const [ready, setReady] = useState(false)
  const [listView, setListView] = useState(false)
  const [search, setSearch] = useSearchParams()
  const { direction, topic } = getSkillSelection(search.get('skill'))
  useEffect(() => setReady(true), [])

  function select(id?: string) {
    const next = new URLSearchParams(search)
    if (id) next.set('skill', id)
    else next.delete('skill')
    setSearch(next, { replace: true, preventScrollReset: true })
  }

  return <section className={styles.page} aria-labelledby="skill-map-title" data-skill-palette>
    <header className={styles.heading}>
      <div>
        <h1 id="skill-map-title">技能图谱</h1>
        <p>浏览技术方向和技能，打开对应的博客专题。</p>
      </div>
      {ready && <div className={styles.views} aria-label="浏览方式" role="group">
        <button type="button" aria-pressed={!listView} onClick={() => setListView(false)}>图谱</button>
        <button type="button" aria-pressed={listView} onClick={() => setListView(true)}>列表</button>
      </div>}
    </header>
    {!ready || listView ? <SkillList /> : <div className={styles.workbench}>
      <SkillCanvas direction={direction} topic={topic} select={select} />
      <aside className={styles.detail} aria-label="技能详情" data-direction={direction?.id}>
        <div aria-live="polite">
          <h2>{topic?.label ?? direction?.label ?? '技能总览'}</h2>
          <p>{topic?.description ?? (direction ? '选择一个技能查看详情，再点当前方向可回到总览。' : '选择技能查看详情，或点击一个方向聚焦分支。')}</p>
        </div>
        {topic && <SkillArticleLink topic={topic} />}
      </aside>
    </div>}
  </section>
}
