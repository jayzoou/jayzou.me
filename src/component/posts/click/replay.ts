export const topic = '/posts/frontend/click-to-screen/'
export const clickEnd = 5
export const orderModes = ['now', 'tick', 'request'] as const
export type OrderMode = typeof orderModes[number]

export type Replay =
  | { lab: 'click'; from: number; to: number; step: number }
  | { lab: 'batch'; wait: boolean; step: number }
  | { lab: 'order'; mode: OrderMode; step: number }

export function replayUrl(replay: Replay) {
  const setting = replay.lab === 'click' ? replay.from + '-' + replay.to :
    replay.lab === 'batch' ? (replay.wait ? 'each' : 'sync') : replay.mode
  const heading = { click: 2, batch: 3, order: 4 }[replay.lab]
  return topic + '?replay=' + replay.lab + '.' + setting + '.' + replay.step + '#heading-' + heading
}

export function readReplay(search: string): Replay | undefined {
  const parts = new URLSearchParams(search).get('replay')?.split('.')
  if (!parts || parts.length !== 3 || !/^\d$/.test(parts[2])) return
  const [lab, setting] = parts
  const step = Number(parts[2])
  if (lab === 'click' && /^[1-9]-[1-9]$/.test(setting) && step <= clickEnd) {
    const [from, to] = setting.split('-').map(Number)
    if (Math.abs(to - from) === 1) return { lab, from, to, step }
  }
  if (lab === 'batch' && (setting === 'each' || setting === 'sync')) {
    const wait = setting === 'each'
    if (step <= (wait ? 6 : 4)) return { lab, wait, step }
  }
  const mode = orderModes.find(m => m === setting)
  if (lab === 'order' && mode && step < orderFrames(mode).length) return { lab, mode, step }
}

export function orderFrames(mode: OrderMode) {
  const idle = '提交订单', pending = '结算中', done = '完成'
  const frame = (label: string, data: string, dom: string, screen: string, note: string) =>
    ({ label, data, dom, screen, note })
  const shown = mode === 'request' ? pending : idle
  const middle = mode === 'now' ? [] : [
    frame('Vue 更新', pending, pending, idle, '读 DOM 已经是「结算中」。顾客还在看上一帧。'),
    ...(mode === 'request' ? [
      frame('等待订单', pending, pending, pending, '这次等待足够长，浏览器在订单返回前呈现了「结算中」。'),
    ] : []),
  ]
  return [
    frame('准备结账', idle, idle, idle, '试试能不能让顾客看见「结算中」。'),
    frame('写入状态', pending, idle, idle, '点击提交，先把状态改成「结算中」。Vue 的更新还在排队。'),
    ...middle,
    frame(mode === 'request' ? '订单返回' : '再次写入', done, mode === 'now' ? idle : pending, shown,
      mode === 'now' ? '同步写了两次。组件一会儿只会读到最后的「完成」。' :
      mode === 'tick' ? 'nextTick 后就在微任务里继续改成「完成」。这次还没等到新画面。' :
        '订单返回，状态改成「完成」。顾客还看得到「结算中」。'),
    frame('更新按钮', done, done, shown, 'Vue 把「完成」写进按钮。现在等浏览器呈现。'),
    frame('呈现画面', done, done, done, mode === 'request' ? '看见了！这次浏览器有机会在等待中画出中间状态。' :
      mode === 'tick' ? 'DOM 里出现过「结算中」，顾客却只看到「完成」。' :
        '「结算中」只在数据里出现过，连 DOM 都跳过了它。'),
  ]
}
