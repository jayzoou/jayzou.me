import { createApp, h, nextTick, onUpdated, ref } from 'vue'

export type Sample = { state: number; dom: number; updates: number }

// Keep the measured component separate from the player so scrubbing never
// changes the update count. A detached element suffices for DOM text reads.
export async function record(from: number, delta: number, writes: number, wait: boolean) {
  const n = ref(from)
  let updates = 0
  const host = document.createElement('div')
  const counter = createApp({
    setup() {
      onUpdated(() => { updates++ })
      return () => h('b', String(n.value))
    },
  })
  counter.mount(host)
  const read = (): Sample => ({ state: n.value, dom: Number(host.textContent), updates })
  try {
    const samples = [read()]
    for (let i = 1; i <= writes; i++) {
      n.value += delta
      samples.push(read())
      if (wait || i === writes) {
        await nextTick()
        samples.push(read())
      }
    }
    return samples
  } finally {
    counter.unmount()
  }
}
