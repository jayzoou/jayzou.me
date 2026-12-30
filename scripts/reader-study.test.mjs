import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { tsImport } from 'tsx/esm/api'
import { allocate, notebook, protocol, record, score, summarize } from './reader-study/study.ts'
import { arms, tasks } from './reader-study/tasks.ts'
import { replay } from '../shared/ai/ragLab.ts'

const group = { task: 'rag', device: '电脑', experience: '初次接触' }
const row = {
  ...group, arm: 'A', variant: '甲', consent: true,
  main: { seconds: 83, end: '作答' }, transfer: { seconds: 17, end: '作答' },
  checks: [true, true, true], hint: false, transferHint: false, copies: 2, cost: 0.1, obstacle: '无',
}
const exit = {
  ...row, arm: 'C', main: { seconds: 20, end: '退出' }, transfer: null,
  checks: [false, false, false], obstacle: '找入口', copies: 0, cost: 0.15,
}
const file = { protocol, setup: { build: 2, models: 1, generation: '关闭', round: 1 }, rows: [row, exit] }

test('首次使用按任务、基础和设备分别轮换组别，每组两轮内甲乙各一次，退出也占一次分配', () => {
  const rows = [exit]
  for (const task of Object.keys(tasks)) {
    const options = arms(task)
    const n = options.length
    for (const g of [{ ...group, task }, { ...group, task, device: '手机' }, { ...group, task, experience: '有经验' }]) {
      const seats = g.device === '电脑' && g.experience === '初次接触' && task === 'rag' ? [exit] : []
      while (seats.length < 4 * n) {
        const next = allocate(rows, g)
        rows.push({ ...row, ...next })
        seats.push(next)
      }
      for (let i = 0; i < seats.length; i += n) {
        assert.deepEqual(new Set(seats.slice(i, i + n).map(s => s.arm)), new Set(options))
        if (i % (n * 2) === 0) assert.equal(new Set(seats.slice(i, i + n * 2).map(s => s.arm + s.variant)).size, 2 * n)
      }
    }
  }
  assert.equal(arms('evidence').includes('D'), false)
  assert.deepEqual(notebook.parse({ ...file, rows }).rows, rows)
})

test('每题的两项主任务与新题缺一不可，独立迁移与全程独立分开', () => {
  for (const task of Object.keys(tasks)) {
    const clean = { ...row, task }
    assert.deepEqual(score(clean), { main: true, transfer: true, independent: true, prompted: false })
    for (let fail = 0; fail < 3; fail++) {
      const partial = { ...clean, checks: row.checks.map((_, i) => i !== fail) }
      assert.deepEqual(score(partial), { main: fail === 2, transfer: fail !== 2, independent: false, prompted: false })
      assert.ok(summarize([partial]).failures.includes(tasks[task].failure[fail]))
    }
    assert.deepEqual(score({ ...clean, hint: true }), { main: true, transfer: true, independent: false, prompted: true })
    assert.deepEqual(score({ ...clean, transferHint: true }), { main: true, transfer: false, independent: false, prompted: true })
  }
})

test('不剔除退出、超时和提示，成本包括未成功尝试，耗时与补充次数另看成功者', () => {
  const timeout = { ...row, transfer: { seconds: 120, end: '超时' }, checks: [true, true, false], copies: 4, cost: 0.25 }
  const assisted = { ...row, hint: true, copies: 0, cost: 0 }
  const rows = [row, assisted, exit, timeout].map(r => record.parse(r))
  const s = summarize(rows)
  assert.deepEqual([s.n, s.main, s.independent, s.prompted, s.transfer, s.exits, s.timeouts], [4, 3, 1, 1, 2, 1, 1])
  assert.deepEqual([s.seconds, s.passedSeconds, s.copies, s.passedCopies, s.unitCost], [100, 100, 1, 2, 0.5])
  assert.equal(summarize([row, exit]).seconds, 60)
  assert.match(s.obstacles, /找入口 × 1/)
  assert.match(s.failures, /主任务退出/)
  assert.match(s.failures, /新题超时/)
  const late = record.parse({ ...row, main: { seconds: 480, end: '超时' }, checks: [false, false, true] })
  assert.equal(score(late).independent, false)
  assert.equal(score(late).transfer, true)
})

test('空批次、零成功、费用缺失与核实为零分别处理', () => {
  assert.equal(summarize([]).seconds, null)
  assert.equal(summarize([exit]).passedSeconds, null)
  assert.equal(summarize([exit]).unitCost, null)
  assert.equal(summarize([row, { ...exit, cost: null }]).unitCost, null)
  assert.equal(summarize([{ ...row, cost: 0 }]).unitCost, 0)
})

test('拒收多余字段、未同意、错误版本、越界计量、重复分组和矛盾的观察记录', () => {
  for (const extra of [
    { consent: false }, { chat: '私人问答' }, { obstacle: '代码选区' }, { userId: '123' },
    { task: 'evidence', arm: 'D' }, { cost: -1 }, { copies: 1.2 },
    { main: { ...row.main, note: 'text' } }, { transfer: null }, { transfer: { seconds: 120, end: '作答' } },
    { main: { seconds: 10, end: '超时' } }, { ...exit, checks: row.checks }, { ...exit, transferHint: true },
  ]) assert.equal(record.safeParse({ ...row, ...extra }).success, false, JSON.stringify(extra))
  for (const extra of [
    { protocol: 'obsolete' }, { setup: { ...file.setup, user: 'id' } }, { session: '123' }, { rows: [row, row] },
    { rows: [...arms('rag').map(arm => ({ ...row, arm })), row] },
  ]) assert.equal(notebook.safeParse({ ...file, ...extra }).success, false)
  assert.deepEqual(notebook.parse(file), file)
})

test('错引评分依据与站内重放一致，工程题可回到原表核对变动和限制', () => {
  const params = { k: 2, grouped: false, omit: false, zero: false, wrong: false }
  const fixed = replay(params)
  const wrong = replay({ ...params, zero: true })
  assert.equal(wrong.answer, fixed.answer)
  assert.equal(wrong.covered && !!wrong.cited && !wrong.supported, true)
  assert.match(wrong.cited.content, /周六/)
  assert.equal(fixed.supported, true)
  const text = readFileSync('pages/posts/ai/aju-article-lookup.mdx', 'utf8')
  for (const fact of ['只看回复，能看出来吗？', 'RAG 有哪些相关文章？ | 1 次 | 0 次', '才由替身接手', '文章网址和章节编号']) {
    assert.ok(text.includes(fact))
  }
})

test('异步题的两个新顺序按真实相册逐步重放，区分送出、回包与最终所在照片', async () => {
  const { replayAlbum, strategies, completeAlbum } = await tsImport('../shared/ai/likeLab.ts', import.meta.url)
  for (const [v, events, expected] of [
    ['甲', ['B','like','A','reply','B'], [[2,8],[1,9]]],
    ['乙', ['B','like','A','B','reply'], [[1,9],[1,9]]],
  ]) {
    assert.equal(completeAlbum(events), true)
    const outcomes = strategies.map(s => replayAlbum(s, events))
    assert.deepEqual(outcomes.map(r => [r.counts.A, r.counts.B]), expected)
    const [question, key] = tasks.album.variants[v]
    assert.ok(question.includes(outcomes[0].steps.join(' → ')))
    for (const counts of expected) assert.ok(key.includes(counts.join('、')))
  }
})
