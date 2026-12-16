export interface Point { x: number; y: number }

// Control distances are fractions of the separation along the departure axis.
export function skillCurve(from: Point, to: Point, vertical: boolean, first = .5, second = .5) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const a = vertical ? { x: from.x, y: from.y + dy * first } : { x: from.x + dx * first, y: from.y }
  const b = vertical ? { x: to.x, y: to.y - dy * second } : { x: to.x - dx * second, y: to.y }
  return { a, b, path: `M${from.x} ${from.y} C${a.x} ${a.y} ${b.x} ${b.y} ${to.x} ${to.y}` }
}
