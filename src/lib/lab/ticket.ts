export const pairs = [[1, 2], [2, 3], [1, 3]] as const
export type Swap = 0 | 1 | 2
export const puzzles: { name: string; moves: Swap[] }[] = [
  { name: '交换两次', moves: [0, 1] },
  { name: '颠倒顺序', moves: [1, 0] },
  { name: '交换四次', moves: [0, 1, 2, 1] },
]

export function track(start: number, moves: readonly Swap[]) {
  const path = [start]
  let position = start
  for (const move of moves) {
    const [a, b] = pairs[move]
    if (position === a) position = b
    else if (position === b) position = a
    path.push(position)
  }
  return path
}

export const rounds = [0, 1, 5, 20, 60, 200]
export type Snapshot = {
  weights: Float64Array
  practice: number
  test: number
}

// Four contiguous blocks: starting cabinet, action, readout, recurrent matrix.
export const width = 8
export const action = 3 * width
export const readout = 6 * width
export const recurrent = 9 * width

export function initialWeights(seed = 1) {
  return Float64Array.from({ length: recurrent + width ** 2 }, (_, i) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return (seed / 2 ** 31 - 1) * (i < readout ? 0.6 : Math.sqrt(3 / width))
  })
}

// No access to the cabinet rules or answer. Each move is just a symbol.
export function predict(weights: Float64Array, start: number, moves: Swap[]) {
  const states = [weights.slice((start - 1) * width, start * width)]
  for (const move of moves) {
    const previous = states[states.length - 1]
    const next = new Float64Array(width)
    for (let j = 0; j < width; j++) {
      let sum = weights[action + move * width + j]
      for (let i = 0; i < width; i++) sum += weights[recurrent + j * width + i] * previous[i]
      next[j] = Math.tanh(sum)
    }
    states.push(next)
  }
  const last = states[states.length - 1]
  const scores = [0, 1, 2].map(box => {
    let score = 0
    for (let j = 0; j < width; j++) score += weights[readout + box * width + j] * last[j]
    return Math.exp(score)
  })
  const total = scores.reduce((sum, value) => sum + value, 0)
  return { states, probabilities: scores.map(x => x / total), guess: scores.indexOf(Math.max(...scores)) + 1 }
}
