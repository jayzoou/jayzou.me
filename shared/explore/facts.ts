import type { ExploreContext } from './context.js'
import { features, type Feature, type Control } from './features.js'
import type { Values } from './actions.js'
import { lookAt } from '../../src/lib/catMotion.js'
import { skillCurve } from '../../src/lib/skillCurve.js'

export function describeChanges(feature: Pick<Feature, 'controls'>, before: Values, after: Values) {
  function label(c: Control, value: Values[string] | undefined) {
    if (c.kind === 'choice') return c.options.find(o => o.value === value)?.label
    if (c.kind === 'switch') return value ? '开' : '关'
    return String(value) + (c.unit ?? '')
  }
  return feature.controls.filter(c => before[c.key] !== after[c.key])
    .map(c => c.label + ' ' + label(c, before[c.key]) + ' → ' + label(c, after[c.key])).join('，')
}

export function catFrame(spot: { x: number; y: number }, compare: boolean, config: Values) {
  const offset = compare ? Math.min(72, Math.abs(spot.x)) * Math.sign(spot.x) : spot.x
  const scale = compare ? 1.65 : 2.125
  const sign = config.direction === 'away' ? -1 : 1
  const pose = lookAt(32 + sign * offset / scale, 32 + sign * spot.y / scale, {
    radius: Number(config.radius), rotation: Number(config.rotation), shift: Number(config.shift),
  })
  return { pose, offset, scale }
}

export const from = { x: 30, y: 27 }
export const to = { x: 270, y: 139 }
export function curveFrame(values: Values) {
  return skillCurve(from, to, values.axis === 'vertical', Number(values.first) / 100, Number(values.second) / 100)
}

export function explainFacts(input: ExploreContext) {
  const feature: Feature | undefined = features.find(f => f.id === input.feature)
  if (!feature) throw new Error('Unknown experiment')
  const initial = Object.fromEntries(feature.controls.map(c => [c.key, c.initial]))
  const point = (p: { x: number; y: number }) => '(' + p.x.toFixed(1) + ', ' + p.y.toFixed(1) + ')'
  const changed = (key: string) => initial[key] !== input.values[key] || input.previous[key] !== input.values[key]
  const eyesChanged = changed('radius') || changed('direction')
  const faceChanged = changed('shift') || changed('direction')
  const headChanged = changed('rotation') || changed('direction')
  function result(values: Values) {
    if (input.spot) {
      const { pose } = catFrame(input.spot, input.compare, values)
      return [
        (headChanged || (!eyesChanged && !faceChanged)) && '转头 ' + pose.rotDeg.toFixed(1) + '°',
        eyesChanged && '左右瞳孔 ' + point(pose.left) + '、' + point(pose.right),
        faceChanged && '鼻尖位移 ' + point(pose.faceShift),
      ].filter(Boolean).join('，')
    }
    const { a, b } = curveFrame(values)
    return '控制点 ' + point(a) + ' 和 ' + point(b)
  }
  const diff = describeChanges(feature, initial, input.values)
  const last = describeChanges(feature, input.previous, input.values)
  const operation = { initial: '初始', set: '调整', undo: '撤销', redo: '重做', reset: '恢复原版' }[input.operation]
  const reason = input.spot
    ? (input.values.rotation === 0 ? '转头幅度为零，头部保持不动。瞳孔独立计算，仍受活动半径限制。' : '转头幅度限制最大角度，实际转角还取决于光点的横向偏移。瞳孔则各自朝目标移动，最远只能移到活动半径。') +
      (input.values.direction === 'away' ? '反向模式把目标绕中心翻到另一侧。' : '') +
      (input.previous.shift !== input.values.shift ? '位移参数改变鼻尖和胡须跟随的距离，不改变眼睛位置。' : '') +
      (input.values.radius === 0 ? '活动半径为零，瞳孔固定在眼睛中心。' : '')
    : '端点固定。起点控制距离决定出发一侧的弯曲程度，终点控制距离决定靠近终点时的走向。当前沿' +
      (input.values.axis === 'vertical' ? '纵向' : '横向') + '计算这两段距离。'
  const effect = (input.spot ? '在同一实验光点下' : '在相同端点下') + '，' +
    '上一步为' + result(input.previous) + '。当前为' + result(input.values) + '。' +
    (input.previous.guides !== input.values.guides ? '辅助线开关只影响标注。' : reason)
  const summary = [
    '**' + feature.title + ' · ' + input.target + '**',
    last && '最近一次' + operation + '为' + last + '。',
    diff ? (diff !== last && '相对原版，' + diff + '。') : '参数与原版一致。',
    (input.spot ? '在同一实验光点下' : '在相同端点下') + '，' +
      (diff ? '原版为' + result(initial) + '。' : '') +
      (last && last !== diff ? '上一步为' + result(input.previous) + '。' : '') + '当前为' + result(input.values) + '。',
    reason + (input.previous.guides !== input.values.guides ? '辅助线开关只影响标注。' : ''),
  ].filter(Boolean).join('\n\n')
  const hint = input.spot && input.values.rotation === 0
    ? '试着把光点从左拖到右，观察头部和眼睛各自的反应。'
    : feature.hint
  return { effect, summary, guide: feature.guide, note: feature.note, hint, file: feature.source.file,
    controls: feature.controls, snapshot: input }
}
