// JSON-safe descriptions. Keep browser handles and executable adapters out of this module.
export type Control = { key: string; label: string } & (
  | { kind: 'range'; min: number; max: number; step: number; initial: number; unit?: string }
  | { kind: 'choice'; options: readonly { value: string; label: string }[]; initial: string }
  | { kind: 'switch'; initial: boolean }
)
export interface Feature {
  id: string
  version: number
  title: string
  question: string
  guide: string
  note: string
  hint: string
  link?: { path: string; label: string }
  controls: readonly Control[]
  source: { label: string; file: string }
}

export const features = [
  {
    id: 'interactive-cat', version: 1, title: '交互小猫', question: '它为什么一直盯着我？',
    guide: '每只眼睛都从自己的中心看向指针。指针越远，瞳孔移得越远，直到碰到活动半径。头部转动另算，最远只偏转 8°。',
    note: '鼠标一秒能发来很多次位置变化。这里每帧只取最后一次，直接更新 SVG 上的瞳孔和胡须，省去整个页头的重复渲染。',
    hint: '拖动光点，或用方向键移动。把转头幅度调到 0°，看看眼睛还会不会追着走。',
    controls: [
      { key: 'radius', kind: 'range', label: '瞳孔活动半径', min: 0, max: 6, step: .1, initial: 3.2 },
      { key: 'rotation', kind: 'range', label: '转头幅度', min: 0, max: 30, step: 1, initial: 8, unit: '°' },
      { key: 'shift', kind: 'range', label: '胡须与鼻尖位移', min: 0, max: 5, step: .1, initial: 1.8 },
      { key: 'direction', kind: 'choice', label: '注视方向', initial: 'toward',
        options: [{ value: 'toward', label: '跟随' }, { value: 'away', label: '反向' }] },
      { key: 'guides', kind: 'switch', label: '显示视线与活动半径', initial: true },
    ],
    source: { label: '瞳孔与转头计算', file: 'src/lib/catMotion.ts' },
  },
  {
    id: 'skill-connections', version: 1, title: '技能图谱', question: '一条曲线怎么连起两个节点？',
    guide: '起点与终点固定，另外两个控制点决定曲线出发和抵达的方向。助手页用卡片的实际位置算端点，完整图谱则把节点和线一起移动、缩放。',
    note: '在助手页的窄屏布局里，下排的连线要穿过两张卡片之间的空隙。先沿中线往下走，再向外弯，能避免线条穿过文字。',
    hint: '拖动空心控制点，或用下方滑块改变曲线。虚线表示切线，实心点是固定的端点。',
    controls: [
      { key: 'first', kind: 'range', label: '起点控制距离', min: 0, max: 100, step: 1, initial: 50, unit: '%' },
      { key: 'second', kind: 'range', label: '终点控制距离', min: 0, max: 100, step: 1, initial: 50, unit: '%' },
      { key: 'axis', kind: 'choice', label: '出发方向', initial: 'vertical',
        options: [{ value: 'vertical', label: '纵向' }, { value: 'horizontal', label: '横向' }] },
      { key: 'guides', kind: 'switch', label: '显示控制点与切线', initial: true },
    ],
    link: { path: '/skills/', label: '打开完整技能图谱' },
    source: { label: '贝塞尔曲线计算', file: 'src/lib/skillCurve.ts' },
  },
] as const satisfies readonly Feature[]

export type FeatureId = typeof features[number]['id']
