import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { skillDirections } from '../../content/skillDirections'
import { skillTopics } from '../../content/skills'
import { skillsPath } from '../../lib/pageRoutes'
import styles from './SkillPreview.module.css'

const previewLimit = 3

function branchPaths(origin: DOMRect, cards: DOMRect[], frame: DOMRect) {
  const [first, second] = cards
  if (!first || !second) return []

  const startX = (origin.left + origin.right) / 2 - frame.left
  const startY = origin.bottom - frame.top
  const rowBottom = Math.max(first.bottom, second.bottom)
  const gutterX = (first.right + second.left) / 2 - frame.left

  return cards.map(card => {
    const endX = (card.left + card.right) / 2 - frame.left
    const endY = card.top - frame.top
    if (card.top === first.top) {
      const middleY = (startY + endY) / 2
      return `M${startX} ${startY} C${startX} ${middleY} ${endX} ${middleY} ${endX} ${endY}`
    }

    // Keep the lower branches between the upper cards until the row gap.
    const side = Math.sign(endX - startX)
    const laneX = gutterX + side * 1.5
    const turnY = (rowBottom + card.top) / 2 - frame.top
    return `M${startX} ${startY} C${startX} ${first.top - frame.top} ${laneX} ${first.top - frame.top} ${laneX} ${turnY - 5} `
      + `Q${laneX} ${turnY} ${laneX + side * 8} ${turnY} H${endX - side * 8} Q${endX} ${turnY} ${endX} ${endY}`
  })
}

export default function SkillPreview() {
  const center = useRef<HTMLAnchorElement>(null)
  const connections = useRef<SVGSVGElement>(null)
  const directions = useRef<HTMLUListElement>(null)
  const [paths, setPaths] = useState<string[]>([])

  useEffect(() => {
    const origin = center.current
    const frame = connections.current
    const list = directions.current
    if (!origin || !frame || !list) return

    const cards = Array.from(list.children)
    const observer = new ResizeObserver(() => {
      const next = branchPaths(origin.getBoundingClientRect(), cards.map(card => card.getBoundingClientRect()), frame.getBoundingClientRect())
      setPaths(current => current.length === next.length && current.every((path, index) => path === next[index]) ? current : next)
    })
    observer.observe(origin)
    observer.observe(list)
    cards.forEach(card => observer.observe(card))
    return () => observer.disconnect()
  }, [])

  return <nav className={styles.preview} aria-label="技能图谱预览" data-skill-palette data-connected={paths.length > 0 || undefined}>
    <svg className={styles.connections} ref={connections} aria-hidden="true" focusable="false">
      {paths.map((path, index) => <path key={skillDirections[index].id} d={path} pathLength={1} />)}
    </svg>
    <div className={styles.flow} aria-hidden="true">
      {paths.map((path, index) => <span key={skillDirections[index].id}
        className={styles.dot} data-direction={skillDirections[index].id}
        style={{ offsetPath: `path("${path}")` }} />)}
    </div>
    <Link className={styles.center} ref={center} to={skillsPath} aria-label="查看完整技能图谱">
      <span>技能图谱</span><span aria-hidden="true" className={styles.centerArrow}>→</span>
      {paths.length > 0 && <span aria-hidden="true" className={styles.launchLine} />}
    </Link>
    <ul className={styles.directions} ref={directions}>
      {skillDirections.map((direction, index) => {
        const topics = skillTopics[direction.id]
        const branchUrl = `${skillsPath}?skill=${direction.id}`
        return <li key={direction.id} className={styles.branch} data-direction={direction.id}>
          {paths[index] && <span aria-hidden="true" className={styles.arrivalBorder} />}
          <Link className={styles.direction} to={branchUrl}>{direction.label}<span aria-hidden="true">→</span></Link>
          <ul className={styles.topics} aria-label={`${direction.label}技能预览`}>
            {topics.slice(0, previewLimit).map(topic => <li key={topic.id}>
              <Link className={styles.topic} to={`${skillsPath}?skill=${topic.id}`}>{topic.label}</Link>
            </li>)}
            {topics.length > previewLimit && <li>
              <Link className={styles.topic} to={branchUrl} aria-label={`查看全部${direction.label}技能`}>...</Link>
            </li>}
          </ul>
        </li>
      })}
    </ul>
  </nav>
}
