import { skillDirections, type SkillDirection } from '../content/skillDirections'
import { skillTopics } from '../content/skills'

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export interface Bounds { left: number; right: number; top: number; bottom: number }
interface Box extends Point, Size {}

export function getSkillLayout(direction: SkillDirection | undefined, compact: boolean) {
  const root: Box = { x: 0, y: compact ? -164 : 0, width: 112, height: 62 }
  const branches = skillDirections.map((item, index) => ({
    ...item,
    x: (index % 2 === 0 ? -1 : 1) * (compact ? 66 : 126),
    y: compact ? -98 + Math.floor(index / 2) * 54 : index < 2 ? -76 : 76,
    width: 102,
    height: 44,
  }))
  const branch = branches.find(item => item.id === direction?.id)
  const items = direction ? skillTopics[direction.id] : []
  const topics = branch ? items.map((item, index) => ({
    ...item,
    x: compact ? (index % 2 === 0 ? -68 : 68) : Math.sign(branch.x) * 270,
    y: compact ? 24 + Math.floor(index / 2) * 54 : (index - (items.length - 1) / 2) * 54,
    width: compact ? 118 : 130,
    height: 44,
  })) : []

  const nodes = [root, ...branches, ...topics]
  const bounds: Bounds = {
    left: Math.min(...nodes.map(node => node.x - node.width / 2)),
    right: Math.max(...nodes.map(node => node.x + node.width / 2)),
    top: Math.min(...nodes.map(node => node.y - node.height / 2)),
    bottom: Math.max(...nodes.map(node => node.y + node.height / 2)),
  }
  return { root, branches, branch, topics, bounds }
}

export function curve(from: Point, to: Point, vertical: boolean) {
  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const controls = vertical ? `${from.x} ${midY} ${to.x} ${midY}` : `${midX} ${from.y} ${midX} ${to.y}`
  return `M${from.x} ${from.y} C${controls} ${to.x} ${to.y}`
}
