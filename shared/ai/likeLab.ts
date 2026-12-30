import { verifications } from './activities.js'
import { createCounter } from './counter.js'

export const cats = { A: '阿橘', B: '芝麻' } as const
export type CatId = keyof typeof cats
export const counterModes = ['共用一个', '各自保存'] as const
export const strategies = ['回复时再看', '点击时记住'] as const
export type Strategy = typeof strategies[number]
export type AlbumEvent = CatId | 'like' | 'reply'
export const eventLimit = 16

// A seventeenth entry marks overflow. Never silently replay a prefix as a whole run.
function record<T>(events: T[], value: T) {
  return events.length > eventLimit ? events : [...events, value]
}

export function createCounters() {
  const pair = { A: createCounter(), B: createCounter() }
  let counts: Record<CatId, number> = { ...verifications.counter.fixed }
  let events: CatId[] = []
  return (mode: typeof counterModes[number] | '每次重建', id: CatId) => {
    const counter = mode === '每次重建' ? createCounter() : mode === '共用一个' ? pair.A : pair[id]
    const n = counter()
    counts = mode === '共用一个' ? { A: n, B: n } : { ...counts, [id]: n }
    events = record(events, id)
    return { counts, events }
  }
}

// The article schedules this callback with a real Promise. Review calls the same
// callback at the recorded reply event, without a network or timing dependency.
export function createPhotos() {
  class Cat {
    constructor(readonly id: CatId, public count: number) {}
    like() { this.count++ }
  }
  const { A, B } = verifications.album.fixed
  const photos = { A: new Cat('A', A), B: new Cat('B', B) }
  let current = photos.A
  let events: AlbumEvent[] = []
  let turned = false
  let pending = 0
  return {
    read(id: CatId) {
      if (current.id === id) return
      if (pending) turned = true
      current = photos[id]
      events = record(events, id)
    },
    begin(strategy: Strategy) {
      const clicked = current
      events = record(events, 'like')
      turned = false
      pending++
      return () => {
        const target = strategy === '点击时记住' ? clicked : current
        target.like()
        pending--
        events = record(events, 'reply')
        return target.id
      }
    },
    snapshot: () => ({ turned, events, current: current.id, counts: { A: photos.A.count, B: photos.B.count } }),
  }
}

export function completeAlbum(events: AlbumEvent[]) {
  let phase: 'idle' | 'waiting' | 'done' = 'idle'
  let current: CatId = 'A'
  for (const step of events) {
    if (step === 'like') {
      if (phase !== 'idle') return false
      phase = 'waiting'
    } else if (step === 'reply') {
      if (phase !== 'waiting') return false
      phase = 'done'
    } else {
      if (step === current) return false
      current = step
    }
  }
  return phase === 'done'
}

export function replayAlbum(strategy: Strategy, events: AlbumEvent[]) {
  const photos = createPhotos()
  let commit: (() => CatId) | undefined
  let sent: CatId | undefined
  let target: CatId | undefined
  let atReply: CatId | undefined
  const steps = []
  for (const event of events) {
    if (event === 'like') {
      sent = photos.snapshot().current
      commit = photos.begin(strategy)
      steps.push('赞' + cats[sent])
    } else if (event === 'reply' && commit) {
      atReply = photos.snapshot().current
      target = commit()
      steps.push('收到回复')
    } else if (event === 'A' || event === 'B') {
      photos.read(event)
      steps.push('翻到' + cats[event])
    }
  }
  if (!sent || !atReply || !target) throw Error('缺少点赞或回复顺序')
  return { ...photos.snapshot(), steps, sent, atReply, target }
}
