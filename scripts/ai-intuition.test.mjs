import assert from 'node:assert/strict'
import { test } from 'node:test'
import { predict, puzzles, rounds, track } from '../src/lib/lab/ticket.ts'
import { exampleProgram, runOrder, orders } from '../src/lib/lab/shipping.ts'
import { generate, probeClue, practiceSentences, sentence, trainContinuation } from '../src/lib/lab/continuation.ts'
import { train } from '../src/lib/lab/ticketTraining.ts'
import { opening, square } from '../src/lib/lab/othello.ts'

test('a missing exchange order leaves two different possible destinations', () => {
  assert.deepEqual(puzzles.map(({ moves }) => track(1, moves)), [
    [1, 2, 3], [1, 1, 2], [1, 2, 3, 1, 1],
  ])
})

test('reproduce the published experiment, including its high-probability error', () => {
  const at60 = train(2)[rounds.indexOf(60)]
  assert.equal(at60.practice, 36)
  assert.equal(at60.test, 94)
  const runs = [2, 3].map(max => Array.from({ length: 10 }, (_, i) => train(max, i + 1).at(-1)))
  const [first, second] = runs.map(group => group[0])
  assert.deepEqual([first.practice, second.practice], [36, 117])
  assert.deepEqual([first.test, second.test], [85, 216])
  assert.deepEqual(runs.map(group => group.reduce((sum, result) => sum + result.test, 0)), [908, 1686])
  const wrong = predict(first.weights, 1, puzzles[2].moves)
  assert.equal(wrong.guess, 2)
  assert.equal((wrong.probabilities[1] * 100).toFixed(2), '99.91')
  assert.equal(predict(second.weights, 1, puzzles[2].moves).guess, 1)
})

test('every visible three-swap suffix corresponds to all three answers when we hide the first swap', () => {
  const weights = train(3).at(-1).weights
  const swaps = [0, 1, 2]
  const seen = new Set()
  for (const start of [1, 2, 3]) for (const b of swaps) for (const c of swaps) for (const d of swaps) {
    seen.add([start, b, c, d].join())
    assert.deepEqual(swaps.map(a => track(start, [a, b, c, d]).at(-1)).sort(), [1, 2, 3])
  }
  assert.equal(seen.size, 81)
  assert.deepEqual(swaps.map(a => predict(weights, 1, [a, 1, 2, 1]).guess), [1, 2, 3])
})

test('the tiny next-token network continues unseen combinations but fails on the paraphrase', () => {
  const weights = trainContinuation()
  const corpus = practiceSentences()
  assert.equal(weights.length, 812)
  assert.equal(new Set(corpus.map(row => row.join(''))).size, 44)
  for (const reverse of [false, true]) for (const key of [false, true]) {
    const input = sentence(reverse, key)
    assert.ok(!corpus.some(row => row.join('').startsWith(input.join(''))))
    const frames = generate(weights, input)
    assert.deepEqual(frames.map(frame => frame.word), [reverse ? '阿橘' : '芝麻', '接过', '了', key ? '钥匙' : '电影票', '。'])
    assert.equal(Math.round(100 * frames[0].attention[4]), 93)
    assert.equal(Math.round(100 * frames[3].attention[2]), 92)
    for (const frame of frames) {
      for (const scores of [frame.attention, frame.probabilities]) {
        assert.ok(Math.abs(scores.reduce((a, b) => a + b) - 1) < 1e-10)
      }
    }
  }
  const changed = generate(weights, ['阿橘', '递给', '芝麻', '电影票', '，'])
  assert.equal(changed.map(frame => frame.word).join(''), '小白接过了明信片。')
})

test('replay the actual learning curve on the reserved handover, including the wrong yet fluent answers', () => {
  const rounds = []
  const trained = trainContinuation(w => rounds.push(w))
  assert.equal(rounds.length, 61)
  assert.deepEqual(trained, rounds[60])
  const frame = i => generate(rounds[i], sentence(false, false))
  assert.equal(rounds.findIndex((_, i) => frame(i).map(f => f.word).join('') === '芝麻接过了电影票。'), 14)
  assert.equal((100 * frame(14)[0].probabilities[1]).toFixed(2), '26.76')
  assert.deepEqual([0, 2, 5, 10, 15, 30, 60].map(i => frame(i).map(f => f.word).join('')), [
    '阿橘奶糖了了了', '阿橘接过了明信片。', '小白接过了鲜鱼。', '芝麻接过了鲜鱼。',
    '芝麻接过了电影票。', '芝麻接过了电影票。', '芝麻接过了电影票。',
  ])
  assert.deepEqual([0, 2, 10, 15, 60].map(i => Math.round(frame(i)[0].attention[4] * 10000)), [1906, 1889, 2841, 4076, 9285])
  assert.deepEqual([0, 2, 10, 15, 60].map(i => Math.round(frame(i)[0].probabilities[1] * 10000)), [636, 771, 2777, 2841, 9998])
})

test('conceal one attention input at a time, keeping correct prefixes and the trained network intact', () => {
  const weights = trainContinuation()
  const before = weights.slice()
  for (const [question, counts] of [['name', [48, 48, 48, 5]], ['item', [48, 48, 12, 48]]]) {
    const results = [undefined, 0, 2, 4].map(i => probeClue(weights, question, i))
    assert.deepEqual(results.map(r => r.correct), counts)
    assert.ok(results.every(r => r.total === 48))
    assert.equal(new Set(results.map(r => r.prefix.join(''))).size, 1)
  }
  const recipient = probeClue(weights, 'name', 4)
  assert.equal(recipient.word, '阿橘')
  assert.equal((recipient.probability * 100).toFixed(2), '0.56')
  const item = probeClue(weights, 'item', 2)
  assert.equal(item.prefix.join(''), '阿橘把电影票递给芝麻，芝麻接过了')
  assert.equal(item.word, '电影票')
  assert.equal((item.probability * 100).toFixed(2), '49.20')
  assert.deepEqual(weights, before)
})

test('orders catch a literal amount, an omitted equality, reversed rates and cold fees on dry goods', () => {
  const totals = changes => orders.map(order => runOrder({ ...exampleProgram, ...changes }, order).total)
  assert.deepEqual(totals({}), [0, 5, 11, 5])
  assert.deepEqual(totals({ name: '免邮金额' }), orders.map(o => o.expected))
  assert.deepEqual(totals({ strict: true }), [6, 11, 11, 5])
  assert.deepEqual(totals({ compareWith: 20 }), [0, 5, 5, 5])
  assert.deepEqual(totals({ add: '5' }), [5, 5, 11, 5])
  assert.deepEqual(totals({ limits: [30, 20] }), [0, 11, 5, 5])
  assert.deepEqual(totals({ cold: 0 }), [0, 0, 6, 0])
})

test('the opening flips D4 on three consecutive moves and the last choice changes legal replies', () => {
  const moves = ['D3', 'C3', 'C4']
  assert.deepEqual([0, 1, 2, 3].map(i => opening(moves.slice(0, i)).board[27]), [-1, 1, -1, 1])
  const left = opening([...moves, 'C5'])
  const right = opening([...moves, 'E3'])
  assert.deepEqual(left.flipped.map(square).sort(), ['C4', 'D5'])
  assert.deepEqual(right.flipped.map(square).sort(), ['D3', 'E4'])
  assert.equal(left.options.length, 9)
  assert.equal(right.options.length, 9)
  assert.ok(left.options.includes('B5') && !right.options.includes('B5'))
  assert.throws(() => opening([...moves, 'D4']), /Invalid move/)
})
