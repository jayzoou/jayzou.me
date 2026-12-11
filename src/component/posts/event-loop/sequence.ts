type Snapshot = { current: string; microtasks: string; timer: string; output: string }

export function sequenceSteps(nested: boolean): Snapshot[] {
  const snapshots: Snapshot[] = [
    { current: '准备执行顶层脚本', microtasks: '', timer: '未登记', output: '' },
    { current: "console.log('A')", microtasks: '', timer: '未登记', output: 'A' },
    { current: 'setTimeout(...)：登记定时器', microtasks: '', timer: '已登记，等待后续任务', output: 'A' },
    { current: '.then(...)：把 C 加入微任务队尾', microtasks: 'C', timer: '等待后续任务', output: 'A' },
    { current: 'queueMicrotask(...)：把 D 加入队尾', microtasks: 'CD', timer: '等待后续任务', output: 'A' },
    { current: "console.log('B')：顶层脚本结束", microtasks: 'CD', timer: '等待后续任务', output: 'AB' },
    { current: "执行微任务 C，打印 'C'", microtasks: 'D', timer: '等待后续任务', output: 'ABC' },
  ]
  if (nested) snapshots.push(
    { current: 'C 追加 F，F 排到 D 后面', microtasks: 'DF', timer: '等待后续任务', output: 'ABC' },
    { current: '执行微任务 D', microtasks: 'F', timer: '等待后续任务', output: 'ABCD' },
    { current: '执行微任务 F，微任务队列已空', microtasks: '', timer: '等待后续任务', output: 'ABCDF' },
  )
  else snapshots.push({ current: '执行微任务 D，微任务队列已空', microtasks: '', timer: '等待后续任务', output: 'ABCD' })
  const last = snapshots.at(-1)!
  snapshots.push({ current: '执行定时器回调 E', microtasks: '', timer: '已执行', output: last.output + 'E' })
  return snapshots
}

// Run the two fixed examples with the browser's actual scheduling primitives.
export function runSequence(nested: boolean, log: (letter: string) => void) {
  log('A')
  const timer = window.setTimeout(() => log('E'), 0)
  void Promise.resolve().then(() => {
    log('C')
    if (nested) queueMicrotask(() => log('F'))
  })
  queueMicrotask(() => log('D'))
  log('B')
  return () => clearTimeout(timer)
}
