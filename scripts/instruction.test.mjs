import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, begin, compareReceipts, demonstrations, followUp, request, trainAssistant } from '../src/lib/lab/checkout.ts'
import { checkOrders, completeRule, extraOrder, memberOrder, practiceCode, probeNumber, trainCode } from '../src/lib/lab/codeLesson.ts'
import { nouns, prompt, read, rounds, train } from '../src/lib/lab/attention.ts'
import { brief, distribution, empty, full, name, optimize, practice, prefer, replyProbability, restoreOpening, trace, write } from '../src/lib/lab/instruction.ts'

const reader = train()[rounds]
const fish = read(reader, prompt()).probabilities
const regular = practice()
const base = regular[24]
const reply = (w, task, start = false) => write(w, task, nouns, fish, start)
const pct = n => (100 * n).toFixed(2)

test('removing only the separator changes the first prediction without training', () => {
  const w = trainCode()[60]
  const snapshot = w.slice()
  const original = completeRule(w, '满')
  const erased = completeRule(w, '满', '金额', '20', false)
  assert.deepEqual(erased.frames[0].prefix, ['金额', '满', '20'])
  assert.deepEqual(erased.words, [';'])
  assert.equal(pct(erased.opening.find(c => c.token === ';').p), '99.72')
  assert.deepEqual(w, snapshot)
  assert.deepEqual(completeRule(w, '满'), original)
})

test('identical observations cannot distinguish a wrong operator, a wrong number and a correct bill', () => {
  const { assistant } = trainAssistant()
  const draft = completeRule(trainCode()[14], '满').words
  const bills = compareReceipts(assistant[60], draft)
  for (const bill of bills) {
    assert.deepEqual(bill.input, ['店规', '20', '实收11'])
    assert.equal(bill.response, '改成20。')
  }
  assert.deepEqual(bills.map(b => [b.order.amount, b.operator, b.limit, b.order.expected, b.actual, b.after]), [
    [20, '>', '20', 5, 11, 11],
    [20, '≥', '50', 5, 11, 5],
    [19, '≥', '20', 11, 11, 11],
  ])
  assert.equal(draft[3], '50')
  assert.equal(compareReceipts(assistant[24], draft)[2].after, 5)
})

test('generate two unseen lines from 22 examples and check the faulty threshold against independent receipts', () => {
  const corpus = practiceCode()
  assert.equal(new Set(corpus.map(row => row.join(''))).size, 22)
  assert.ok(!corpus.some(row => row[0] === '金额' && row[2] === '20'))
  const code = trainCode()
  const draft = completeRule(code[14], '满')
  assert.deepEqual(completeRule(code[8], '满').words, ['return', '积分', '>=', '30', ';'])
  assert.deepEqual(draft.words, ['return', '金额', '>=', '50', ';'])
  assert.equal(pct(draft.chances.find(c => c.amount === '20').p), '25.31')
  assert.equal(pct(completeRule(code[15], '满').chances.find(c => c.amount === '20').p), '28.99')
  for (const round of [15, 60]) {
    assert.deepEqual(completeRule(code[round], '满').words, ['return', '金额', '>=', '20', ';'])
    assert.deepEqual(completeRule(code[round], '超过').words, ['return', '金额', '>', '20', ';'])
  }
  assert.deepEqual(completeRule(code[14], '超过').words, ['return', '金额', '>', '20', ';'])
  assert.deepEqual(checkOrders(draft.words).map(r => r.actual), [0, 11, 11, 5])
  assert.equal(checkOrders(completeRule(code[8], '满').words), null)
  for (const [value, expected] of [['10', 5], ['20', 11]]) {
    const words = ['return', '金额', '>=', value, ';']
    assert.ok(checkOrders(words).every(r => r.actual === r.expected))
    assert.equal(checkOrders(words, [extraOrder])[0].actual, expected)
  }
})

test('only member receipts between the two thresholds expose the undercharge', () => {
  const receipts = Array.from({ length: 32 }, (_, amount) => memberOrder(amount))
  const low = checkOrders(['return', '金额', '>=', '10', ';'], receipts)
  const high = checkOrders(['return', '金额', '>=', '20', ';'], receipts)
  assert.ok(high.every(r => r.expected === r.actual))
  const missed = low.filter(r => r.actual !== r.expected)
  assert.deepEqual(missed.map(r => r.amount), [10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
  assert.ok(missed.every(r => r.actual === 5 && r.expected === 11))
})

test('supplying a prefix changes the next token without updating the worksheet model', () => {
  const w = regular[0]
  const copy = w.slice()
  const original = reply(w, 0)
  assert.equal(original.text, '＿＿。')
  assert.equal(pct(original.history[0].probs[0]), '74.59')
  assert.equal(pct(original.history[0].probs[name]), '0.41')
  assert.equal(pct(distribution(w, 0, 1)[name]), '94.40')
  assert.equal(reply(w, 0, true).text, '鱼。')
  assert.equal(pct(reply(w, 0, true).history[0].probs[name]), '93.55')
  assert.equal(write(w, 0, nouns, read(reader, prompt(1)).probabilities, true).text, '冰箱。')
  assert.deepEqual(w, copy)
  assert.deepEqual(reply(w, 0), original)
})

test('the first token flips on round four and the style follows the supplied demonstrations', () => {
  for (const task of [1, 2]) {
    assert.equal(reply(regular[0], task).text, '＿＿。')
    assert.equal(reply(regular[1], task).text, '它指的是鱼。')
  }
  assert.equal(reply(regular[4], 2).text, '它指的是鱼。')
  assert.deepEqual(reply(regular[4], 1).history.map(step => step.word), ['鱼', '。'])
  assert.equal(reply(regular[3], 1).text, '它指的是鱼。')
  assert.equal(reply(regular[4], 1).text, '鱼。')
  for (const [i, long, short] of [[3, '45.21', '30.18'], [4, '36.28', '43.89']]) {
    const p = reply(regular[i], 1).history[0].probs
    assert.equal(pct(p[1]), long)
    assert.equal(pct(p[2]), short)
  }
  const reversed = practice(true)
  assert.deepEqual(reversed[0], regular[0])
  for (const [w, short, long] of [[base, 1, 2], [reversed[24], 2, 1]]) {
    assert.equal(reply(w, short).text, '鱼。')
    assert.equal(reply(w, long).text, '它指的是鱼。')
  }
})

test('the full reply includes its period and agrees with numerical gradients', () => {
  for (const path of [brief, full, empty]) {
    const { log, gradient } = trace(base, 0, path)
    const probability = path.reduce((p, token, i) => p * distribution(base, 0, path[i - 1])[token], 1)
    assert.ok(Math.abs(Math.exp(log) - probability) < 1e-12)
    for (let j = 0; j < base.length; j++) {
      const w = base.slice()
      w[j] += 1e-5
      const plus = trace(w, 0, path).log
      w[j] -= 2e-5
      const minus = trace(w, 0, path).log
      assert.ok(Math.abs((plus - minus) / 2e-5 - gradient[j]) < 1e-8)
    }
  }
  const short = w => pct(fish[0] * Math.exp(trace(w, 0, brief).log))
  assert.equal(short(base), '30.86')
  assert.equal(short(prefer(base, false, 1)), '74.24')
})

test('shared opening scores transfer a vote to a different instruction and a second example repairs it', () => {
  const copy = base.slice()
  for (const long of [true, false]) {
    const preferred = long ? '它指的是鱼。' : '鱼。'
    const unbalanced = prefer(base, long, 40)
    assert.deepEqual(unbalanced.slice(8, 16), base.slice(8, 16))
    assert.notDeepEqual(unbalanced.slice(0, 4), base.slice(0, 4))
    for (const task of [0, 1, 2]) assert.equal(reply(unbalanced, task).text, preferred)
    const balanced = prefer(base, long, 40, true)
    assert.equal(reply(balanced, 0).text, preferred)
    assert.equal(reply(balanced, 1).text, '鱼。')
    assert.equal(reply(balanced, 2).text, '它指的是鱼。')
  }
  assert.deepEqual(base, copy)
})

test('the losing answer changes the update even when the winning answer is identical', () => {
  const probabilities = w => [brief, full, empty].map(path => pct(replyProbability(w, path, fish[0])))
  const vote = rejected => optimize(base, [{ prompt: 0, chosen: brief, rejected }], 1)
  assert.deepEqual(probabilities(base), ['30.86', '62.17', '1.96'])
  assert.deepEqual(probabilities(vote(full)), ['74.24', '20.23', '1.73'])
  assert.deepEqual(probabilities(vote(empty)), ['54.72', '40.55', '0.47'])
  assert.equal(replyProbability(base, empty, 0), replyProbability(base, empty, 1))
})

test('restoring only the shared scores reverses both spillovers without undoing the neutral preference', () => {
  for (const [long, turn, request] of [[true, 27, 1], [false, 19, 2]]) {
    const original = reply(base, request)
    const preferred = long ? '它指的是鱼。' : '鱼。'
    assert.equal(reply(prefer(base, long, turn - 1), request).text, original.text)
    assert.equal(reply(prefer(base, long, turn), request).text, preferred)
    const trained = prefer(base, long, 40)
    const reset = restoreOpening(trained, base)
    assert.deepEqual(reset.slice(4), trained.slice(4))
    assert.equal(reply(trained, request).text, preferred)
    assert.equal(reply(reset, 0).text, preferred)
    assert.equal(reply(reset, request).text, original.text)
    assert.deepEqual(reply(reset, request).history[0], original.history[0])
  }
})

test('the changed prefix and the comparator both matter, while a trained line tracks one edit at a time', () => {
  const code = trainCode()
  for (const [term, op, p20, p50, winner] of [
    ['满', '>=', '25.31', '29.32', '50'], ['满', '>', '27.67', '28.74', '50'],
    ['超过', '>=', '25.65', '28.83', '50'], ['超过', '>', '28.78', '27.24', '20'],
  ]) {
    const { twenty, fifty, word } = probeNumber(code[14], term, op)
    assert.deepEqual([pct(twenty), pct(fifty), word], [p20, p50, winner])
  }
  const { frames } = completeRule(code[60], '满')
  assert.deepEqual(frames.map(f => f.prefix.length), [4, 5, 6, 7, 8])
  assert.deepEqual(frames.slice(1, 4).map((f, i) => pct(f.attention[i])), ['87.94', '83.03', '88.18'])
  for (const field of ['金额', '积分']) for (const amount of ['20', '30']) {
    assert.deepEqual(completeRule(code[60], '满', field, amount).words, ['return', field, '>=', amount, ';'])
    assert.deepEqual(completeRule(code[60], '超过', field, amount).words, ['return', field, '>', amount, ';'])
  }
})

test('fine-tuning changes the request and the tool loop independently checks both learned patches', () => {
  const { assistant, swapped } = trainAssistant()
  assert.ok(demonstrations(false).every(row => !row.includes('20')))
  assert.deepEqual(assistant[0], swapped[0])
  assert.equal(pct(request(assistant[5], '跑跑').probability), '39.98')
  assert.equal(pct(request(assistant[6], '跑跑').probability), '85.03')
  assert.equal(request(assistant[6], '讲讲').text, '按会员门槛算。')
  assert.equal(request(assistant[8], '讲讲').text, '试算会员20。')
  assert.equal(request(swapped[60], '讲讲').text, '试算会员20。')
  assert.equal(request(swapped[60], '跑跑').text, '按会员门槛算。')
  const draft = completeRule(trainCode()[14], '满').words
  for (const [round, threshold, fifth] of [[24, '10', 5], [60, '20', 11]]) {
    const w = assistant[round]
    const copy = w.slice()
    assert.equal(followUp(w, 5), '不改。')
    assert.equal(followUp(w, 11), '改成' + threshold + '。')
    assert.equal(followUp(w, 6), '')
    const start = begin(w, draft)
    assert.equal(start.total, undefined)
    assert.equal(advance(begin(swapped[60], draft), w, true).next, 'stop')
    const run = advance(start, w, true)
    assert.equal(run.total, 11)
    const requestEdit = advance(run, w, true)
    assert.deepEqual(requestEdit.draft, draft)
    const denied = advance(requestEdit, w, false)
    assert.equal(denied.next, 'stop')
    assert.equal(denied.passed, undefined)
    assert.equal(denied.draft[3], '50')
    const edited = advance(requestEdit, w, true)
    assert.equal(edited.draft[3], threshold)
    const retest = advance(edited, w, true)
    assert.equal(retest.total, 5)
    assert.equal(retest.passed, 4)
    const done = advance(retest, w, true)
    assert.equal(done.next, 'stop')
    assert.equal(done.log.at(-1).text, '不改。')
    assert.equal(checkOrders(done.draft, [extraOrder])[0].actual, fifth)
    assert.equal(draft[3], '50')
    assert.deepEqual(w, copy)
  }
})
