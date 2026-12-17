export const changes = [
  { label: '改背景色', property: 'background-color', value: '#86d9c2', skip: 1, note: '只换底色，大小和位置都没变。通常要重新绘制。' },
  { label: '改宽度', property: 'width', value: '66%', skip: 0, note: '文字可能换行，下一行按钮也可能跟着动。' },
  { label: '改文字', property: 'textContent', value: '阿橘气泡水 · 青柠味', skip: 0, note: '字变多了，要重新确定文字占多少空间。' },
  { label: '放大字', property: 'font-size', value: '24px', skip: 0, note: '字形和行高变了，需要重新排版。' },
  { label: '向右移', property: 'transform', value: 'translateX(32px)', skip: 3, note: '占位不动。若已有合适的合成层，动画中间帧可复用已画好的内容。' },
  { label: '变透明', property: 'opacity', value: '0.4', skip: 3, note: '在可独立合成的前提下，动画中间帧可以只调整透明度。' },
  { label: '隐藏提示', property: 'display', value: 'none', skip: 0, note: '提示不再生成布局框，下面的按钮上移。' },
  { label: '加内边距', property: 'padding', value: '22px', skip: 0, note: '边框内留白变多，盒子的高度可能改变。' },
  { label: '加外边距', property: 'margin-left', value: '32px', skip: 0, note: '外边距参与排版，后面的元素也会受影响。' },
  { label: '改高度', property: 'height', value: '94px', skip: 0, note: '盒子占据的高度变了，下面的按钮跟着移动。' },
  { label: '加阴影', property: 'box-shadow', value: '0 5px 18px #ffb25588', skip: 1, note: '阴影画在盒子外面，不影响邻居的位置。' },
  { label: '换字色', property: 'color', value: '#8d3153', skip: 1, note: '文字墨色变了，仍然用原来的排版。' },
  { label: '保留位置', property: 'visibility', value: 'hidden', skip: 1, note: '提示被隐藏，但保留了原来的空间。' },
] as const

export const stages = {
  HTML: [3, '网页文本', '浏览器收到一段有开始和结束标签的文字。', '读到商品名称', '遇到 h2 开始标签，创建标题元素。'],
  CSS: [4, '样式规则', '样式表写下哪些元素该长什么样。', '加一条规则', '.checkout 选中了结算按钮，声明橙色背景。'],
  DOM: [3, '节点树', '解析器把标签和文字组织成一棵树。', '加一罐', '数量和小计的文字节点需要更新。'],
  CSSOM: [4, '样式表对象模型', '浏览器解析 CSS，保存选择器和声明。', '关闭一条规则', '少了一条候选规则，最终背景色可能改变。'],
  样式: [7, 'Style', '找出匹配的规则，确定每个元素的样式。', '隐藏提示', '提示的 display 变成 none。'],
  布局: [8, 'Layout', '排好盒子，算出大小和位置。', '收起提示', '少一行占位，结算按钮就能往上移。'],
  绘制: [9, 'Paint', '记录背景、文字、边框等的绘制顺序。', '把按钮换成绿色', '只改底色时，通常能沿用布局，更新绘制内容。'],
  合成: [10, 'Composite', '把准备好的图像按位置和顺序组合。', '移动浮标', '如果浮标可独立合成，就有机会复用已经画好的图像。'],
  屏幕: [26, '呈现', '一次屏幕刷新只能呈现当时准备好的画面。', '连续改两次文字', '如果中间没有绘制机会，顾客就只能看到最后的文字。'],
  页面空白: [11, '等待资源', '页面迟迟没出现，先看解析和首次绘制在等谁。', '放慢样式表', '本例头部样式表尚未就绪，商品即使已解析也还没有显示。'],
  按钮跳动: [17, '位置变化', '图片到达时才腾位置，后面的按钮被挤开了。', '提前留位置', '图片填进预留的格子，按钮不再移动。'],
  动画卡顿: [16, '反复读写', '主线程忙着重新计算位置，可能赶不上下一帧。', '改为批量处理', '先读完再统一写，减少交替读写带来的同步布局风险。'],
} as const
export type Stage = keyof typeof stages

export function stageFor(id: string): Stage {
  const n = Number(id.slice(8))
  if ([2, 3].includes(n)) return 'DOM'
  if (n === 4) return 'CSSOM'
  if ([6, 7].includes(n)) return '样式'
  if ([5, 8, 21, 22, 23].includes(n)) return '布局'
  if ([9, 18].includes(n)) return '绘制'
  if ([10, 19].includes(n)) return '合成'
  if ([11, 12, 13, 14, 25].includes(n)) return '页面空白'
  if ([15, 16, 24].includes(n)) return '动画卡顿'
  if (n === 17) return '按钮跳动'
  return n === 26 ? '屏幕' : 'HTML'
}
