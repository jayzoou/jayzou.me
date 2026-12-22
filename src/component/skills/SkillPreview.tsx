import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { skillDirections } from '../../content/skillDirections'
import { featuredSkills, skillTopics } from '../../content/skills'
import { skillsPath } from '../../lib/pageRoutes'
import { skillCurve } from '../../lib/skillCurve'
import { useExploreTarget } from '../../lib/explore/targets'
import styles from './SkillPreview.module.css'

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
      return skillCurve({ x: startX, y: startY }, { x: endX, y: endY }, true).path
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
  const preview = useRef<HTMLElement>(null)
  const { publish } = useExploreTarget('skill-connections', '助手页技能预览', preview)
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
    const observer = new ResizeObserver(entries => {
      // A phone's reply panel hides the graph. Reading its geometry while
      // WebKit reports only empty boxes can trigger another layout in this pass.
      if (entries.every(entry => !entry.contentRect.width)) return
      const area = frame.getBoundingClientRect()
      if (!area.width || !area.height) return

      const boxes = cards.map(card => card.getBoundingClientRect())
      const next = branchPaths(origin.getBoundingClientRect(), boxes, area)
      publish(() => ({
        '预览宽度': `${Math.round(area.width)} px`, '每行方向': String(boxes.filter(b => b.top === boxes[0].top).length),
        '连线数': String(next.length), '首张卡片宽度': `${Math.round(boxes[0].width)} px`,
      }))
      setPaths(current => current.length === next.length && current.every((path, index) => path === next[index]) ? current : next)
    })
    observer.observe(origin)
    observer.observe(list)
    cards.forEach(card => observer.observe(card))
    return () => observer.disconnect()
  }, [publish])

  return <nav ref={preview} className={styles.preview} aria-label="技能图谱预览" data-skill-palette data-connected={paths.length > 0 || undefined}>
    <svg className={styles.connections} ref={connections} aria-hidden="true" focusable="false">
      {paths.map((path, index) => <path key={skillDirections[index].id} className={styles.track} d={path} pathLength={1} />)}
      {paths.map((path, index) => <path key={`light-${skillDirections[index].id}`}
        className={styles.dot} data-direction={skillDirections[index].id} d={path} pathLength={1} />)}
    </svg>
    <Link className={styles.center} ref={center} to={skillsPath} aria-label="查看完整技能图谱">
      <span>技能图谱</span><span aria-hidden="true" className={styles.centerArrow}>→</span>
      {paths.length > 0 && <span aria-hidden="true" className={styles.launchLine} />}
    </Link>
    <ul className={styles.directions} ref={directions}>
      {skillDirections.map((direction, index) => {
        const topics = featuredSkills(direction.id)
        const extra = skillTopics[direction.id].length - topics.length
        const branchUrl = `${skillsPath}?skill=${direction.id}`
        return <li key={direction.id} className={styles.branch} data-direction={direction.id}>
          {paths[index] && <span aria-hidden="true" className={styles.arrivalBorder} />}
          <Link className={styles.direction} to={branchUrl}>{direction.label}<span aria-hidden="true">→</span></Link>
          <ul className={styles.topics} aria-label={`${direction.label}技能预览`}>
            {topics.map(topic => <li key={topic.id}>
              <Link className={styles.topic} to={`${skillsPath}?skill=${topic.id}`}>{topic.label}</Link>
            </li>)}
            {extra > 0 && <li>
              <Link className={styles.topic} to={branchUrl} aria-label={`查看全部${direction.label}技能`}>+{extra}</Link>
            </li>}
          </ul>
        </li>
      })}
    </ul>
  </nav>
}
