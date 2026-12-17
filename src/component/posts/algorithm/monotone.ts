type WeatherStep = {
  today: number
  pending: number[]
  waits: number[]
  resolved?: number
}

// Save one decision at a time. A single day may clear several waiting days.
export function weatherTrace(temps: readonly number[]) {
  const pending: number[] = []
  const waits = temps.map(() => 0)
  const frames: WeatherStep[] = []
  const starts: number[] = []
  let comparisons = 0
  function save(today: number, resolved?: number) {
    frames.push({ today, pending: [...pending], waits: [...waits], resolved })
  }
  save(0)
  for (const [today, temp] of temps.entries()) {
    starts.push(frames.length - 1)
    while (pending.length) {
      comparisons++
      const day = pending[pending.length - 1]
      if (temps[day] >= temp) break
      pending.pop()
      waits[day] = today - day
      save(today, day)
    }
    pending.push(today)
    save(today + 1)
  }
  // Each successful search scans exactly wait days. Failed ones reach the end.
  const scans = waits.reduce((total, wait, i) => total + (wait || temps.length - i - 1), 0)
  return { frames, starts, comparisons, scans }
}

type QueueChange = { action: '过期' | '淘汰' | '入队'; day: number; before: number[] }

export function windowTrace(values: readonly number[], width: number) {
  const deque: number[] = []
  let head = 0
  return values.map((value, today) => {
    const changes: QueueChange[] = []
    if (head < deque.length && deque[head] <= today - width) {
      changes.push({ action: '过期', day: deque[head], before: deque.slice(head) })
      head++
    }
    while (head < deque.length && values[deque[deque.length - 1]] <= value) {
      changes.push({ action: '淘汰', day: deque[deque.length - 1], before: deque.slice(head) })
      deque.pop()
    }
    changes.push({ action: '入队', day: today, before: deque.slice(head) })
    deque.push(today)
    return { changes, queue: deque.slice(head), max: today >= width - 1 ? values[deque[head]] : undefined }
  })
}
