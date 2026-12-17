export const loading = ['普通脚本', 'defer', 'async'] as const
type Timing = { label: string; from: number; until: number; type: 'fetch' | 'work' | 'html' }

// One tick is 100 ms. The two external scripts are discovered together (preload
// scanner). Only the parser and script execution share the simulated main thread.
export function schedule(mode: typeof loading[number], css: number, data: number, cart: number, cost: number) {
  const rows: Timing[] = []
  function span(label: string, from: number, until: number, type: Timing['type']) {
    rows.push({ label, from, until, type })
  }
  span('解析', 0, 2, 'html')
  span('样式表', 0, css, 'fetch')
  const ready = [data + 2, cart + 2]
  const names = ['价格', '购物车']
  ready.forEach((at, i) => span(names[i], 2, at, 'fetch'))
  let time = 2
  let parsing = 6
  let parsed = 0
  function parseUntil(until: number) {
    const n = Math.min(parsing, until - time)
    if (n <= 0) return
    span('解析', time, time + n, 'html')
    parsing -= n
    time += n
    if (!parsing) parsed = time
  }
  const order = mode === 'async' && cart < data ? [1, 0] : [0, 1]
  const runs = order.map(i => {
    if (mode === 'async') parseUntil(ready[i])
    if (mode === 'defer') parseUntil(Infinity)
    time = Math.max(time, ready[i], mode === 'async' ? 0 : css)
    const start = time
    time += cost
    span('执行', start, time, 'work')
    return { name: names[i], start, end: time }
  })
  parseUntil(Infinity)
  // A rendering opportunity is assumed after parsing the sample content,
  // once styles are ready and no script is running.
  let first = Math.max(parsed, css)
  for (const run of runs) if (run.start <= first && first < run.end) first = run.end
  return { rows, runs, first, parsed, end: Math.max(first, time), broken: order[0] === 1 }
}

