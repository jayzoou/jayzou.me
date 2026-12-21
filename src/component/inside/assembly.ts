import { modules, type Module } from './inventory'

export const keys = Object.keys(modules) as Module[]
export const assembled = { react: true, mdx: true, static: true, assets: true, assistant: true }
export const empty = { react: false, mdx: false, static: false, assets: false, assistant: false }
export type Assembly = Record<Module, boolean>

export type Display = {
  likes: number[]
  mdx: number
  route: number
  assets: number
  question: number
}

// Positions, snap zones and the HTML hit targets share the illustration's coordinate system.
export const width = 540
export const height = 642
export const sockets = {
  react:     { x: 262, y: 296, w: 393, h: 80, pinX: 29, pinY: 301, fold: 13, scale: .19 },
  mdx:       { x: 262, y: 490, w: 393, h: 88, pinX: 29, pinY: 489, fold: -84, scale: .19 },
  static:    { x: 262, y: 399, w: 393, h: 86, pinX: 510, pinY: 407, fold: -49, scale: .19 },
  assets:    { x: 320, y: 129, w: 60, h: 46, pinX: 510, pinY: 73, fold: 86, scale: .95 },
  assistant: { x: 412, y: 174, w: 79, h: 77, pinX: 510, pinY: 216, fold: 86, scale: .72 },
}
export const bay = (id: Module) => ({ x: 62 + keys.indexOf(id) * 104, y: 586 })
export const sleeves = {
  react: 'React 电路板', mdx: 'MDX 卡带', static: 'SidePages 印刷机', assets: 'AssetTally 仪表', assistant: '千问芯片',
}
export const disconnected = {
  react: '静态 HTML 还在，点赞暂停',
  mdx: '缺少原稿，等待插入卡带',
  static: '没有预生成的 HTML，先等脚本',
  assets: '仪表已取下，网页仍能运行',
  assistant: '千问离线，站内检索仍可用',
}

export type Motion = { id: Module; x: number; y: number; scale: number; dock: boolean }
export type Point = { x: number; y: number }
export type Pickup = { id: Module; fromSlot: boolean; start: Point }

export function dragPosition({ id, fromSlot, start }: Pickup, cursor: Point): Motion {
  const socket = sockets[id]
  const origin = fromSlot ? socket : bay(id)
  const dx = cursor.x - start.x
  const dy = cursor.y - start.y
  // A part can be grabbed by either edge. Keep the grab point under the finger as it scales.
  const travel = Math.hypot(dx, dy)
  const wide = socket.w > 100
  const dock = fromSlot ? travel < (wide ? 65 : 45)
    : Math.abs(cursor.y - socket.y) < (wide ? 48 : 55) && Math.abs(cursor.x - socket.x) < (wide ? 212 : 62)
  const scale = fromSlot
    ? 1 - Math.min(1, travel / 210) * (wide ? .56 : 0)
    : socket.scale + Math.min(1, travel / 142) * (1 - socket.scale)
  // Ease the miniature out of the tray, then pull it into the correct socket.
  if (!fromSlot && dock) return { id, dock, scale: 1, x: socket.x + (cursor.x - socket.x) * .07, y: socket.y + (cursor.y - socket.y) * .12 }
  const offset = fromSlot ? scale : Math.max(0, 1 - travel / 60)
  const x = cursor.x + (origin.x - start.x) * offset
  const y = cursor.y + (origin.y - start.y) * offset
  return {
    id, dock, scale,
    x: Math.max(15, Math.min(width - 15, x)),
    y: Math.max(12, Math.min(height - 16, y)),
  }
}
