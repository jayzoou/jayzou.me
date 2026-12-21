import { action, initialWeights, predict, readout, recurrent, rounds, track, width, type Snapshot, type Swap } from './ticket.ts'

interface Example {
  start: number
  moves: Swap[]
  end: number
}

function problems(length: number) {
  const rows: Example[] = []
  function extend(start: number, moves: Swap[]) {
    if (moves.length === length) {
      rows.push({ start, moves, end: track(start, moves)[length] })
      return
    }
    for (const move of [0, 1, 2] as const) extend(start, [...moves, move])
  }
  for (let start = 1; start <= 3; start++) extend(start, [])
  return rows
}

// Differentiate the final answer's cross-entropy through every step of the sequence.
function accumulate(weights: Float64Array, gradient: Float64Array, { start, moves, end }: Example) {
  const { states, probabilities } = predict(weights, start, moves)
  const last = states[moves.length]
  let change = new Float64Array(width)
  probabilities.forEach((probability, box) => {
    const error = probability - Number(box + 1 === end)
    for (let j = 0; j < width; j++) {
      const index = readout + box * width + j
      gradient[index] += error * last[j]
      change[j] += error * weights[index]
    }
  })
  for (let t = moves.length - 1; t >= 0; t--) {
    const earlier = new Float64Array(width)
    for (let j = 0; j < width; j++) {
      const delta = change[j] * (1 - states[t + 1][j] ** 2)
      gradient[action + moves[t] * width + j] += delta
      for (let i = 0; i < width; i++) {
        const index = recurrent + j * width + i
        gradient[index] += delta * states[t][i]
        earlier[i] += delta * weights[index]
      }
    }
    change = earlier
  }
  for (let j = 0; j < width; j++) gradient[(start - 1) * width + j] += change[j]
}

export function train(maxMoves: 2 | 3, seed = 1) {
  const practice = (maxMoves === 2 ? [1, 2] : [1, 2, 3]).flatMap(problems)
  const test = problems(4)
  const weights = initialWeights(seed)
  const gradient = new Float64Array(weights.length)
  const first = gradient.slice()
  const second = gradient.slice()
  const snapshots: Snapshot[] = []
  const correct = (rows: Example[]) => rows.filter(row => predict(weights, row.start, row.moves).guess === row.end).length

  for (let t = 0; t <= rounds[rounds.length - 1]; t++) {
    if (t > 0) {
      gradient.fill(0)
      for (const row of practice) accumulate(weights, gradient, row)
      // Full-batch Adam. Held-out questions are only used in the snapshot below.
      for (let i = 0; i < weights.length; i++) {
        const g = gradient[i] / practice.length
        first[i] = 0.9 * first[i] + 0.1 * g
        second[i] = 0.999 * second[i] + 0.001 * g * g
        weights[i] -= 0.035 * first[i] / (1 - 0.9 ** t) / (Math.sqrt(second[i] / (1 - 0.999 ** t)) + 1e-8)
      }
    }
    if (rounds.includes(t)) snapshots.push({ weights: weights.slice(), practice: correct(practice), test: correct(test) })
  }
  return snapshots
}
