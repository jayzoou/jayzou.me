import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, List, Network } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { skillDirections } from '../../content/skillDirections'
import { getSkillDestination, getSkillSelection, skillTopics, type SkillTopic } from '../../content/skills'
import { useHydrated } from '../../lib/useHydrated'
import Button from '../ui/Button'
import SkillCanvas from './SkillCanvas'
import RelatedTools from '../uses/RelatedTools'
import styles from './SkillMap.module.css'

const topicCount = skillDirections.reduce((sum, direction) => sum + skillTopics[direction.id].length, 0)

function SkillArticleLink({ topic }: { topic: SkillTopic }) {
  const destination = getSkillDestination(topic)
  return destination && <Link className={styles.articleLink} to={destination.path}>
    <span>{destination.action} · {destination.label}</span><ArrowRight size={16} aria-hidden />
  </Link>
}

function SkillList({ selected }: { selected?: string }) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (!current) return
    current.focus({ preventScroll: true })
    current.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return <div ref={list} className={styles.list} role="region" aria-label="技能列表">
    {skillDirections.map(direction => <section key={direction.id} className={styles.listGroup} data-direction={direction.id}>
      <h2 aria-current={selected === direction.id || undefined} tabIndex={-1}>
        {direction.label}<span>{skillTopics[direction.id].length} 项</span>
      </h2>
      <ul>
        {skillTopics[direction.id].map(topic => <li key={topic.id} aria-current={selected === topic.id || undefined} tabIndex={-1}>
          <h3>{topic.label}</h3>
          <p>{topic.description}</p>
          <SkillArticleLink topic={topic} />
          <RelatedTools kind="skill" id={topic.id} />
        </li>)}
      </ul>
    </section>)}
  </div>
}

export default function SkillMapPage() {
  const ready = useHydrated()
  const [listView, setListView] = useState(false)
  const [search, setSearch] = useSearchParams()
  const { direction, topic } = getSkillSelection(ready ? search.get('skill') : null)
  const detail = useRef<HTMLElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLElement>(null)
  const reveal = useRef(false)

  useEffect(() => {
    if (!reveal.current) return
    reveal.current = false
    if (topic) detail.current?.scrollIntoView({ block: 'nearest' })
    else if (!direction) viewport.current?.focus()
  }, [direction, topic])

  function select(id?: string) {
    if (topic && id === topic.id) {
      detail.current?.scrollIntoView({ block: 'nearest' })
      return
    }
    const next = new URLSearchParams(search)
    if (id) next.set('skill', id)
    else next.delete('skill')
    reveal.current = true
    setSearch(next, { replace: true, preventScrollReset: true })
  }

  return <section ref={page} className={styles.page} aria-labelledby="skill-map-title" data-skill-palette>
    <header className={styles.heading} data-sticky={listView || undefined}>
      <h1 id="skill-map-title">技能图谱</h1>
      {ready && <div className={styles.views} aria-label="浏览方式" role="group">
        <Button aria-pressed={!listView} onClick={() => {
          if (listView && page.current && page.current.getBoundingClientRect().top < 0) page.current.scrollIntoView({ block: 'start' })
          setListView(false)
        }}><Network size={16} aria-hidden />图谱</Button>
        <Button aria-pressed={listView} onClick={() => setListView(true)}><List size={16} aria-hidden />列表</Button>
      </div>}
    </header>
    <p className={styles.summary}>
      {skillDirections.length} 个方向 · {topicCount} 项技能
      {ready && !listView && <span><BookOpen size={15} aria-hidden />有相关阅读</span>}
    </p>
    {!ready || listView ? <SkillList selected={topic?.id ?? direction?.id} /> : <div className={styles.workbench}>
      <SkillCanvas viewport={viewport} direction={direction} topic={topic} select={select} />
      <aside ref={detail} className={styles.detail} aria-label="技能详情" data-direction={direction?.id}>
        {direction && <Button className={styles.back} onClick={() => select()}><ArrowLeft size={16} aria-hidden />返回总览</Button>}
        <div aria-live="polite" aria-atomic="true">
          <h2>{topic?.label ?? direction?.label ?? '技能总览'}</h2>
          <p>{topic?.description ?? (direction ? `这个方向有 ${skillTopics[direction.id].length} 项技能，选择一项查看详情。` : '点方向聚焦分支，点技能查看说明和相关阅读。')}</p>
          {topic && <SkillArticleLink topic={topic} />}
          {topic && <RelatedTools kind="skill" id={topic.id} />}
        </div>
        <div className={styles.directions} role="group" aria-label="切换方向">
          {skillDirections.map(item => <button type="button" key={item.id} data-direction={item.id}
            aria-pressed={direction === item} onClick={() => select(direction === item ? undefined : item.id)}>
            {item.label}<span>{skillTopics[item.id].length} 项</span><ChevronRight size={15} aria-hidden />
          </button>)}
        </div>
      </aside>
    </div>}
  </section>
}
