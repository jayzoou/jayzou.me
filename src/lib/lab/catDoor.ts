// The picture shown in the article and the network input come from the same RGB bytes.
export const side = 16
export const channels = side * side * 3
export const units = 4
export const stride = channels + 1
export const readout = units * stride
export const bias = readout + units
export type Cat = '阿橘' | '芝麻'
export type Seat = '红' | '蓝'
export type Sample = { pixels: Uint8Array; input: Float64Array; label: number }
type Palette = Record<string, readonly [number, number, number]>

const face = [
  '..............',
  '..##......##..',
  '..#o#....#o#..',
  '..#op####po#..',
  '..#oooooooo#..',
  '.#oooooooooo#.',
  '.#oooooooooo#.',
  '.#o##oooo##o#.',
  '.#o#woooow#o#.',
  '.#boowppwoob#.',
  '.#owww##wwwo#.',
  '..##wwwwww##..',
]

export function portrait(cat: Cat, seat: Seat, shift = 0, blink = false, light = 0): Sample {
  const ginger = cat === '阿橘'
  const palette: Palette = {
    '.': [52, 72, 75], '#': [48, 35, 40], o: ginger ? [244, 163, 75] : [154, 158, 172],
    w: [255, 236, 196], p: [245, 134, 122], b: [236, 123, 87],
    t: ginger ? [178, 86, 34] : [91, 92, 111],
    s: seat === '红' ? [204, 68, 51] : [51, 122, 204],
    h: seat === '红' ? [251, 144, 102] : [110, 188, 250],
    d: seat === '红' ? [142, 52, 57] : [38, 77, 144],
  }
  const pixels = new Uint8Array(channels)
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const col = x - 1 - shift
    let key = face[y]?.[col] ?? '.'
    if (y === 4 && [4, 6, 7, 9].includes(col)) key = ginger ? 't' : 'o'
    if (y === 5 && (col === 6 || col === 7)) key = ginger ? 't' : 'w'
    if (y === 6 && (col === 6 || col === 7) && !ginger) key = 'w'
    if (y === 8 && blink && [3, 4, 9, 10].includes(col)) key = 'o'
    if (y === 12) key = x === 0 || x === 15 ? '.' : 'h'
    if (y === 13 || y === 14) key = 's'
    if (y === 15) key = x === 0 || x === 15 ? '.' : 'd'
    if (y === 12 && [3, 4, 9, 10].includes(col)) key = 'w'
    const rgb = palette[key]
    for (let c = 0; c < 3; c++) pixels[(y * side + x) * 3 + c] = Math.min(255, rgb[c] + light)
  }
  return { pixels, input: Float64Array.from(pixels, n => n / 255), label: Number(ginger) }
}

const cats: Cat[] = ['阿橘', '芝麻']
export function practice(mixed: boolean) {
  const rows: Sample[] = []
  for (const cat of cats) for (const shift of [-1, 0, 1]) for (const blink of [true, false]) {
    for (const light of [-8, 8]) {
      const swapped = mixed && blink !== (light > 0)
      rows.push(portrait(cat, (cat === '阿橘') !== swapped ? '红' : '蓝', shift, blink, light))
    }
  }
  return rows
}

export function exam() {
  const rows: Sample[] = []
  for (const cat of cats) for (const seat of ['红', '蓝'] as const) {
    for (const blink of [false, true]) rows.push(portrait(cat, seat, 0, blink))
  }
  return rows
}

export function initial(seed = 1) {
  return Float64Array.from({ length: bias + 1 }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed / 2 ** 31 - 1) * (i < readout ? 0.08 : 0.8)
  })
}

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

// One pixel on the seat. The little two-input gate has a separate loss landscape.
export const seatPixel = (14 * side + 7) * 3

export function landscape(rows: Sample[], red: number, blue: number) {
  let loss = 0
  let correct = 0
  let dr = 0
  let db = 0
  for (const { input, label } of rows) {
    const r = input[seatPixel]
    const b = input[seatPixel + 2]
    const score = r * red + b * blue
    if (Number(score >= 0) === label) correct++
    loss += penalty(score, label)
    const delta = sigmoid(score) - label
    dr += delta * r
    db += delta * b
  }
  return { red, blue, correct, loss: loss / rows.length, dr: dr / rows.length, db: db / rows.length }
}

export type Point = ReturnType<typeof landscape>
export const gateRate = 3

export function downhill(rows: Sample[], p: Point) {
  // Opposite examples in the balanced workbook cancel at the origin.
  if (Math.hypot(p.dr, p.db) < 1e-14) return p
  return landscape(rows, p.red - gateRate * p.dr, p.blue - gateRate * p.db)
}

export function predict(weights: Float64Array, input: Float64Array) {
  const hidden = new Float64Array(units)
  let score = weights[bias]
  for (let j = 0; j < units; j++) {
    const offset = j * stride
    let sum = weights[offset + channels]
    for (let i = 0; i < channels; i++) sum += input[i] * weights[offset + i]
    hidden[j] = sigmoid(sum)
    score += hidden[j] * weights[readout + j]
  }
  return { hidden, score, probability: sigmoid(score) }
}

// Binary cross-entropy from a logit, without rounding the displayed probability.
export function penalty(score: number, label: number) {
  return Math.max(score, 0) - score * label + Math.log1p(Math.exp(-Math.abs(score)))
}

export function evaluate(weights: Float64Array, rows: Sample[]) {
  let loss = 0
  let correct = 0
  for (const row of rows) {
    const { score } = predict(weights, row.input)
    loss += penalty(score, row.label)
    if (Number(score >= 0) === row.label) correct++
  }
  return { loss: loss / rows.length, correct }
}

function hiddenSlope(delta: number, activation: number) {
  return delta * activation * (1 - activation)
}

export function gradient(weights: Float64Array, rows: Sample[]) {
  const grad = new Float64Array(weights.length)
  for (const { input, label } of rows) {
    const { hidden, probability } = predict(weights, input)
    const error = (probability - label) / rows.length
    grad[bias] += error
    for (let j = 0; j < units; j++) {
      grad[readout + j] += error * hidden[j]
      const signal = hiddenSlope(error * weights[readout + j], hidden[j])
      const offset = j * stride
      grad[offset + channels] += signal
      for (let i = 0; i < channels; i++) grad[offset + i] += signal * input[i]
    }
  }
  return grad
}

export const rate = 0.2
export const lastRound = 40

export function train(weights: Float64Array, rows: Sample[], steps: number) {
  let next = weights
  for (let n = 0; n < steps; n++) {
    const grad = gradient(next, rows)
    next = next.map((value, i) => value - rate * grad[i])
  }
  return next
}

// Probe the two different edges on the path from the red channel to B to the logit.
// Finite changes are demonstrations only. Training uses the analytic gradient above.
export const toB = stride + seatPixel
export const fromB = readout + 1
export type Connection = 1 | 0 | -1

// Take the derivative at the untouched input weight. The trial is a separate
// forward pass, only requested once the reader has seen the estimate.
export function traceB(row: Sample, connection: Connection) {
  const w = initial()
  w[fromB] *= connection
  const before = predict(w, row.input)
  const out = before.probability - row.label
  const exitFactor = w[fromB]
  const inputFactor = hiddenSlope(row.input[seatPixel], before.hidden[1])
  const atB = out * exitFactor
  const incoming = atB * inputFactor
  const loss = penalty(before.score, row.label)
  function probe(amount: number) {
    const trial = w.slice()
    trial[toB] += amount
    const after = predict(trial, row.input)
    const newLoss = penalty(after.score, row.label)
    return { after, loss: newLoss, change: newLoss - loss }
  }
  return { before, loss, out, atB, incoming, exitFactor, inputFactor, probe }
}

export function compareB(rows: Sample[]) {
  const w = initial()
  const before = evaluate(w, rows).loss
  const slope = gradient(w, rows)[fromB]
  w[fromB] += 0.01
  const after = evaluate(w, rows).loss
  return { before, after, slope, change: after - before }
}
