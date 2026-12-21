const names = ['阿橘', '芝麻', '奶糖', '小白']
const items = ['电影票', '钥匙', '明信片', '鲜鱼']
export const vocabulary = [...names, ...items, '把', '递给', '，', '接过', '了', '。']
const width = 16
const positions = 10
const size = vocabulary.length
// A single attention operation. The last token queries positions, not content.
// Each token has a value vector, a shortcut to the hidden layer and a readout.
const value = positions * size
const shortcut = value + width * size
const output = shortcut + width * size
const count = output + width * size

export function sentence(reverse: boolean, key: boolean) {
  return [reverse ? '芝麻' : '阿橘', '把', key ? '钥匙' : '电影票', '递给', reverse ? '阿橘' : '芝麻', '，']
}

export function percent(p: number) {
  return p < .0001 ? '<0.01%' : p > .9999 ? '>99.99%' : (p * 100).toFixed(2) + '%'
}

function softmax(scores: Float64Array) {
  const max = Math.max(...scores)
  const values = scores.map(x => Math.exp(x - max))
  const total = values.reduce((a, b) => a + b)
  return values.map(x => x / total)
}

function forward(w: Float64Array, input: number[], mask?: number) {
  const last = input[input.length - 1]
  const start = last * positions
  const scoresByPosition = w.slice(start, start + input.length)
  // Mask one attention edge, keeping the prefix and all position indices intact.
  if (mask !== undefined) scoresByPosition[mask] = -Infinity
  const attention = softmax(scoresByPosition)
  const hidden = new Float64Array(width)
  for (let j = 0; j < width; j++) {
    let sum = w[shortcut + last * width + j]
    for (let i = 0; i < input.length; i++) sum += attention[i] * w[value + input[i] * width + j]
    hidden[j] = Math.tanh(sum)
  }
  const scores = new Float64Array(size)
  for (let k = 0; k < size; k++) {
    for (let j = 0; j < width; j++) scores[k] += w[output + k * width + j] * hidden[j]
  }
  return { attention, hidden, probabilities: softmax(scores) }
}

// Both lessons use the same 14-way network, with the stop token last.
export function generate(w: Float64Array, prompt: string[], tokens = vocabulary) {
  const history = []
  const prefix = [...prompt]
  while (prefix.length <= positions) {
    const state = forward(w, prefix.map(token => tokens.indexOf(token)))
    const index = state.probabilities.indexOf(Math.max(...state.probabilities))
    const word = tokens[index]
    history.push({ ...state, prefix: [...prefix], word })
    if (index === size - 1) break
    prefix.push(word)
  }
  return history
}

function handovers() {
  const rows: string[][] = []
  for (const from of names) for (const to of names) for (const item of items) {
    if (from === to) continue
    rows.push([from, '把', item, '递给', to, '，', to, '接过', '了', item, '。'])
  }
  return rows
}

const rows = handovers()
export function practiceSentences() {
  // Reserve all four exchanges between the first two cats involving tickets or keys.
  return rows.filter(row => names.indexOf(row[0]) >= 2 || names.indexOf(row[4]) >= 2 || items.indexOf(row[2]) >= 2)
}

// Ask the two questions independently. Supply the true prefix even if the model
// would have chosen a different recipient. The shortcut from the last token stays intact.
export function probeClue(w: Float64Array, task: 'name' | 'item', mask?: number) {
  const end = task === 'name' ? 6 : 9
  function inspect(row: string[]) {
    const input = row.slice(0, end).map(token => vocabulary.indexOf(token))
    const { probabilities } = forward(w, input, mask)
    const word = vocabulary[probabilities.indexOf(Math.max(...probabilities))]
    return { word, probability: probabilities[vocabulary.indexOf(row[end])] }
  }
  const example = [...sentence(false, false), '芝麻', '接过', '了', '电影票']
  return {
    ...inspect(example), prefix: example.slice(0, end), target: example[end],
    correct: rows.filter(row => inspect(row).word === row[end]).length, total: rows.length,
  }
}

// Cross-entropy on each answer token, with the original prefix supplied at training time.
function accumulate(w: Float64Array, g: Float64Array, input: number[], target: number) {
  const { attention, hidden, probabilities } = forward(w, input)
  const last = input[input.length - 1]
  const change = new Float64Array(width)
  for (let k = 0; k < size; k++) {
    const error = probabilities[k] - Number(k === target)
    for (let j = 0; j < width; j++) {
      const index = output + k * width + j
      g[index] += error * hidden[j]
      change[j] += error * w[index]
    }
  }
  const dAttention = new Float64Array(input.length)
  for (let j = 0; j < width; j++) {
    const d = change[j] * (1 - hidden[j] ** 2)
    g[shortcut + last * width + j] += d
    for (let i = 0; i < input.length; i++) {
      const index = value + input[i] * width + j
      g[index] += d * attention[i]
      dAttention[i] += d * w[index]
    }
  }
  const mean = attention.reduce((sum, a, i) => sum + a * dAttention[i], 0)
  for (let i = 0; i < input.length; i++) {
    g[last * positions + i] += attention[i] * (dAttention[i] - mean)
  }
}

export function trainContinuation(record?: (weights: Float64Array) => void) {
  return trainBlocks(vocabulary, practiceSentences(), 6, record)
}

export function trainBlocks(tokens: string[], examples: string[][], start: number, record?: (w: Float64Array) => void, initial?: Float64Array) {
  if (tokens.length !== size) throw new Error('Unexpected vocabulary size')
  let seed = 1
  const w = initial?.slice() ?? Float64Array.from({ length: count }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return (seed / 2 ** 31 - 1) * .25
  })
  const samples = examples.flatMap(row => {
    const ids = row.map(token => tokens.indexOf(token))
    if (ids.includes(-1) || ids.length > positions + 1) throw new Error('Invalid training row')
    return ids.slice(start).map((target, i) => ({ input: ids.slice(0, start + i), target }))
  })
  const g = new Float64Array(count)
  const m = new Float64Array(count)
  const v = new Float64Array(count)
  record?.(w.slice())
  for (let t = 1; t <= 60; t++) {
    g.fill(0)
    for (const { input, target } of samples) accumulate(w, g, input, target)
    const rate = .07 * Math.sqrt(1 - .999 ** t) / (1 - .9 ** t)
    for (let j = 0; j < count; j++) {
      const d = g[j] / samples.length
      m[j] = .9 * m[j] + .1 * d
      v[j] = .999 * v[j] + .001 * d * d
      w[j] -= rate * m[j] / (Math.sqrt(v[j]) + 1e-8)
    }
    record?.(w.slice())
  }
  return w
}
