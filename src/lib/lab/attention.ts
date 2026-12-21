// A two-layer, single-head causal attention exercise. Each token starts
// with a one-hot identity. Layer one writes two numbers next to it.
export const animals = ['鱼', '虾', '螃蟹', '泥鳅']
export const appliances = ['冰箱', '冰柜', '冷藏柜', '展示柜']
export const clues = ['还活着', '没插电']
export const nouns = [...animals, ...appliances]
export const words = [...nouns, ...clues, '阿橘', '把', '放进了', '往', '里放了', '，', '发现', '它', '。', '说的是']
export const pronoun = 7
export const cluePosition = 8
export const rounds = 60
const size = words.length
const choices = nouns.length
const head = 2
const scale = 1 / Math.sqrt(head)
const q1 = 0
const k1 = size * head
const v1 = 2 * k1
const q2 = 3 * k1
const k2 = q2 + (size + head) * head
const v2 = k2 + (size + head) * head
const count = v2 + (size + head) * choices
type Vec = Float64Array

export function prompt(clue = 0, a = 0, b = 0, reverse = false) {
  const start = reverse ? ['阿橘', '往', appliances[b], '里放了', animals[a]] :
    ['阿橘', '把', animals[a], '放进了', appliances[b]]
  return [...start, '，', '发现', '它', clues[clue], '。', '说的是'].map(t => words.indexOf(t))
}

function examples() {
  const rows = []
  for (let a = 0; a < animals.length; a++) for (let b = 0; b < appliances.length; b++) {
    for (const reverse of [false, true]) for (const clue of [0, 1]) {
      rows.push({ ids: prompt(clue, a, b, reverse), target: clue ? animals.length + b : a, held: a === b })
    }
  }
  return rows
}

export const workbook = examples()

export function shorten(ids: number[], cut: number) {
  if (cut === 1) return ids.filter((_, i) => i !== pronoun)
  if (cut === 2) return [ids[2], ids[4], ids[cluePosition], ids[ids.length - 1]]
  if (cut === 3) return ids.filter((_, i) => i !== cluePosition)
  return ids
}

export function initial(seed = 2) {
  return Float64Array.from({ length: count }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return (seed / 2 ** 31 - 1) * 0.35
  })
}

function softmax(raw: Vec) {
  const max = Math.max(...raw)
  const values = raw.map(x => Math.exp(x - max))
  const sum = values.reduce((s, x) => s + x, 0)
  return values.map(x => x / sum)
}

function dot(x: Vec, y: Vec) {
  let sum = 0
  for (let j = 0; j < x.length; j++) sum += x[j] * y[j]
  return sum
}

function add(out: Vec, vector: Vec, factor: number) {
  for (let j = 0; j < out.length; j++) out[j] += vector[j] * factor
}

// Project the token identity (a row lookup) and, on layer two, its local context.
function project(w: Vec, base: number, id: number, context?: Vec) {
  const width = base === v2 ? choices : head
  const start = base + id * width
  const result = w.slice(start, start + width)
  if (context) for (let i = 0; i < head; i++) {
    const offset = base + (size + i) * width
    for (let j = 0; j < width; j++) result[j] += context[i] * w[offset + j]
  }
  return result
}

function attend(query: Vec, keys: Vec[], values: Vec[], end: number, block?: number) {
  const raw = new Float64Array(end + 1)
  for (let i = 0; i <= end; i++) raw[i] = dot(query, keys[i]) * scale
  if (block !== undefined) raw[block] = -Infinity
  const weights = softmax(raw)
  const message = new Float64Array(values[0].length)
  for (let i = 0; i <= end; i++) add(message, values[i], weights[i])
  return { query, raw, weights, message }
}

export function valueOfToken(w: Vec, id: number) {
  return project(w, v1, id)
}

// Intervene only on a single query. Other rows keep their original keys and
// values, and the next layer still gets the unchanged token identities.
type Intervention = { exchangeKeys: true } | { substitute: number } | { block: number }

export function read(w: Vec, ids: number[], edit?: Intervention) {
  const last = ids.length - 1
  const firstKeys = ids.map(id => project(w, k1, id))
  const firstValues = ids.map(id => project(w, v1, id))
  let clueKeys = firstKeys
  let clueValues = firstValues
  if (edit && !('block' in edit)) {
    const fish = ids.indexOf(words.indexOf('鱼'))
    const fridge = ids.indexOf(words.indexOf('冰箱'))
    if ('exchangeKeys' in edit && fish >= 0 && fridge >= 0) {
      clueKeys = firstKeys.slice()
      clueKeys[fish] = firstKeys[fridge]
      clueKeys[fridge] = firstKeys[fish]
    } else if ('substitute' in edit && fish >= 0) {
      clueValues = firstValues.slice()
      clueValues[fish] = valueOfToken(w, edit.substitute)
    }
  }
  const first = ids.map((id, i) => attend(project(w, q1, id),
    i === cluePosition ? clueKeys : firstKeys, i === cluePosition ? clueValues : firstValues, i))
  const query = project(w, q2, ids[last], first[last].message)
  const keys = ids.map((id, i) => project(w, k2, id, first[i].message))
  const values = ids.map((id, i) => project(w, v2, id, first[i].message))
  const answer = attend(query, keys, values, last, edit && 'block' in edit ? edit.block : undefined)
  const probabilities = softmax(answer.message)
  const winner = probabilities.indexOf(Math.max(...probabilities))
  return { firstKeys, firstValues, clueKeys, clueValues, first, keys, values, answer, probabilities, winner }
}

// Backpropagate through the weighted sum, softmax and scaled dot products.
function backward(state: ReturnType<typeof attend>, keys: Vec[], values: Vec[], delta: Vec,
  accumulate: (index: number, key: Vec, value: Vec) => void) {
  const dq = new Float64Array(head)
  const mean = dot(delta, state.message)
  for (let i = 0; i < state.weights.length; i++) {
    const p = state.weights[i]
    const change = p * (dot(delta, values[i]) - mean) * scale
    add(dq, keys[i], change)
    accumulate(i, state.query.map(x => x * change), delta.map(x => x * p))
  }
  return dq
}

export function gradient(w: Vec, g: Vec, { ids, target }: { ids: number[]; target: number }) {
  const { first, answer, keys, values, firstKeys, firstValues, probabilities } = read(w, ids)
  const hidden = ids.map(() => new Float64Array(head))
  function back(base: number, index: number, delta: Vec) {
    const width = delta.length
    const start = base + ids[index] * width
    for (let j = 0; j < width; j++) g[start + j] += delta[j]
    if (base < q2) return
    for (let i = 0; i < head; i++) {
      const offset = base + (size + i) * width
      for (let j = 0; j < width; j++) {
        g[offset + j] += first[index].message[i] * delta[j]
        hidden[index][i] += w[offset + j] * delta[j]
      }
    }
  }
  probabilities[target] -= 1
  const dq = backward(answer, keys, values, probabilities, (i, dk, dv) => {
    back(k2, i, dk)
    back(v2, i, dv)
  })
  back(q2, ids.length - 1, dq)
  first.forEach((state, i) => {
    const q = backward(state, firstKeys, firstValues, hidden[i], (j, dk, dv) => {
      back(k1, j, dk)
      back(v1, j, dv)
    })
    back(q1, i, q)
  })
}

export function train(seed = 2) {
  const w = initial(seed)
  const samples = workbook.filter(row => !row.held)
  const g = new Float64Array(count)
  const m = new Float64Array(count)
  const v = new Float64Array(count)
  const snapshots = [w.slice()]
  for (let t = 1; t <= rounds; t++) {
    g.fill(0)
    for (const sample of samples) gradient(w, g, sample)
    const rate = .05 * Math.sqrt(1 - .999 ** t) / (1 - .9 ** t)
    for (let j = 0; j < count; j++) {
      const d = g[j] / samples.length
      m[j] = .9 * m[j] + .1 * d
      v[j] = .999 * v[j] + .001 * d * d
      w[j] -= rate * m[j] / (Math.sqrt(v[j]) + 1e-8)
    }
    snapshots.push(w.slice())
  }
  return snapshots
}
