// Four possible moves. The noun move is split across the eight nouns by
// the frozen reader from the preceding lesson. A period ends generation.
export const blank = 0
export const lead = 1
export const name = 2
export const stop = 3
export const endings = ['不提要求', '只写名称', '用完整的句子回答']
export const phrases = ['＿＿', '它指的是', '名词', '。']
export const empty = [blank, stop]
export const brief = [name, stop]
export const full = [lead, name, stop]
type Weights = Float64Array

// Row 0 is shared by all openings. Rows 1–3 correspond to instructions,
// rows 4–6 to the previous move. Only these 28 parameters are updated.
export function distribution(w: Weights, prompt: number, previous?: number) {
  const offset = 4 * (previous === undefined ? 1 + prompt : 4 + previous)
  const scores = w.slice(offset, offset + 4)
  if (previous === undefined) for (let i = 0; i < 4; i++) scores[i] += w[i]
  const max = Math.max(...scores)
  const exp = scores.map(x => Math.exp(x - max))
  const total = exp.reduce((a, b) => a + b)
  return exp.map(x => x / total)
}

// log P and its gradient, omitting the constant noun term.
export function trace(w: Weights, prompt: number, path: number[]) {
  const gradient = new Float64Array(w.length)
  let log = 0
  path.forEach((move, t) => {
    const prev = t ? path[t - 1] : undefined
    const p = distribution(w, prompt, prev)
    log += Math.log(p[move])
    const row = t ? 4 + path[t - 1] : 1 + prompt
    for (let i = 0; i < 4; i++) {
      const d = Number(i === move) - p[i]
      gradient[4 * row + i] += d
      if (!t) gradient[i] += d
    }
  })
  return { log, gradient }
}

function step(w: Weights, rows: number[][][], rate: number) {
  const next = w.slice()
  const n = rows.flat().length
  rows.forEach((paths, prompt) => {
    for (const path of paths) {
      const { gradient } = trace(w, prompt, path)
      for (let i = 0; i < next.length; i++) next[i] += rate * gradient[i] / n
    }
  })
  return next
}

export function practice(reverse = false) {
  let w: Weights = new Float64Array(28)
  for (let t = 0; t < 60; t++) w = step(w, [[empty, empty, empty, full]], 1)
  const rounds = [w]
  for (let t = 0; t < 24; t++) {
    w = step(w, [[brief, full, full], [reverse ? full : brief], [reverse ? brief : full]], 1)
    rounds.push(w)
  }
  return rounds
}

type Pair = { prompt: number; chosen: number[]; rejected: number[] }

// DPO with beta = 1. Even against a blank, the frozen noun term drops
// out when we subtract the reference log odds from the current log odds.
export function optimize(reference: Weights, pairs: Pair[], count: number) {
  const targets = pairs.map(pair => ({
    ...pair, margin: trace(reference, pair.prompt, pair.chosen).log - trace(reference, pair.prompt, pair.rejected).log,
  }))
  let w = reference.slice()
  for (let t = 0; t < count; t++) {
    const next = w.slice()
    for (const { prompt, chosen, rejected, margin } of targets) {
      const a = trace(w, prompt, chosen)
      const b = trace(w, prompt, rejected)
      const scale = 1 / (1 + Math.exp(a.log - b.log - margin))
      for (let i = 0; i < w.length; i++) next[i] += scale * (a.gradient[i] - b.gradient[i]) / targets.length
    }
    w = next
  }
  return w
}

export function prefer(reference: Weights, long: boolean, count: number, counter = false) {
  const chosen = long ? full : brief
  const rejected = long ? brief : full
  const pairs = [{ prompt: 0, chosen, rejected }]
  if (counter) pairs.push({ prompt: long ? 1 : 2, chosen: rejected, rejected: chosen })
  return optimize(reference, pairs, count)
}

export function restoreOpening(w: Weights, reference: Weights) {
  const copy = w.slice()
  copy.set(reference.subarray(0, 4))
  return copy
}

export function replyProbability(w: Weights, path: number[], nounProbability: number) {
  return Math.exp(trace(w, 0, path).log) * (path.includes(name) ? nounProbability : 1)
}

// Greedy decoding compares individual tokens, not the combined noun mass.
export function write(w: Weights, prompt: number, nouns: string[], reader: Weights, supplied = false) {
  const best = reader.indexOf(Math.max(...reader))
  let previous = supplied ? lead : undefined
  const history = []
  for (let t = 0; t < 6; t++) {
    const probs = distribution(w, prompt, previous)
    probs[name] *= reader[best]
    const move = probs.indexOf(Math.max(...probs))
    history.push({ probs, word: move === name ? nouns[best] : phrases[move] })
    if (move === stop) break
    previous = move
  }
  return { history, text: history.map(item => item.word).join('') }
}
