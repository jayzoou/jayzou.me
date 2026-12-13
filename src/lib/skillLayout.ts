import { skillDirections, type SkillDirection } from '../content/skillDirections'
import { skillTopics } from '../content/skills'

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export interface Bounds { left: number; right: number; top: number; bottom: number }
interface Box extends Point, Size {}

export function getSkillLayout(direction: SkillDirection | undefined, compact: boolean) {
  const root: Box = { x: 0, y: compact && direction ? -164 : 0, width: 112, height: 62 }
  const topicCounts = skillDirections.map(item => skillTopics[item.id].length)
  const topRows = Math.max(1, ...topicCounts.slice(0, 2))
  const bottomRows = Math.max(1, ...topicCounts.slice(2))
  const rowSpacing = compact ? 49 : 52
  const branchGap = 66
  const branches = skillDirections.map((item, index) => {
    const lower = index >= 2
    const side = index % 2 === 0 ? -1 : 1
    const x = side * (compact ? 66 : 126)
    const y = direction
      ? (compact ? (lower ? -44 : -98) : (lower ? 76 : -76))
      : (compact ? 76 + (lower ? topRows * rowSpacing + branchGap : 0)
        : (lower ? 1 : -1) * ((lower ? topRows - 1 : bottomRows - 1) * rowSpacing + branchGap) / 2)
    const items = !direction || direction.id === item.id ? skillTopics[item.id] : []
    const topics = items.map((topic, position) => ({
      ...topic,
      x: compact ? (direction ? (position % 2 === 0 ? -68 : 68) : x) : side * 270,
      y: compact ? (direction ? 24 + Math.floor(position / 2) * 54 : y + 50 + position * rowSpacing)
        : (direction ? 0 : y) + (position - (items.length - 1) / 2) * (direction ? 54 : rowSpacing),
      width: compact ? 118 : 130,
      height: 44,
    }))
    return { ...item, x, y, width: 102, height: 44, lower, topics }
  })

  const nodes = [root, ...branches, ...branches.flatMap(branch => branch.topics)]
  const bounds: Bounds = {
    left: Math.min(...nodes.map(node => node.x - node.width / 2)),
    right: Math.max(...nodes.map(node => node.x + node.width / 2)),
    top: Math.min(...nodes.map(node => node.y - node.height / 2)),
    bottom: Math.max(...nodes.map(node => node.y + node.height / 2)),
  }
  return { root, branches, bounds }
}

export function curve(from: Point, to: Point, vertical: boolean) {
  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const controls = vertical ? `${from.x} ${midY} ${to.x} ${midY}` : `${midX} ${from.y} ${midX} ${to.y}`
  return `M${from.x} ${from.y} C${controls} ${to.x} ${to.y}`
}
