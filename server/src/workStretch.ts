// Keep continuity in this API process. Only the short animation cue is public.
// Sampling already happens on local desk reads or accepted Mac heartbeats.
export function createWorkStretch(clock = Date.now, random = Math.random) {
  let last = 0
  let validUntil = 0
  let next = 0
  let showUntil = 0

  function sample(active: boolean, maxGap: number) {
    const now = clock()
    if (!active || now < last || now >= validUntil) {
      next = showUntil = 0
    }
    last = now
    validUntil = active ? now + maxGap : 0
    if (!active) return
    if (next && now >= next) {
      // Long enough for the 15-second snapshot fallback to catch the cue.
      showUntil = now + 20_000
      next = 0
    }
    if (!next) next = now + (40 + random() * 10) * 60_000
  }

  function visible() {
    const now = clock()
    return now >= last && now < validUntil && now < showUntil
  }

  return { sample, visible }
}
