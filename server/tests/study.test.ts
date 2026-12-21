import { test } from 'node:test'
import assert from 'node:assert/strict'
import { studySchema } from '../../shared/ai/study.ts'
import { articles } from '../../src/content/catalog.ts'
import { preference, stepsFor, studyRequest } from '../../src/lib/ai/learning.ts'

test('study goals adapt to time, level, practice and opt-outs', () => {
  const plan = studyRequest('我刚入门，帮我规划一条 15 分钟的闭包学习路线')?.plan
  assert.ok(plan)
  assert.deepEqual(stepsFor(plan).map(s => s.article.title), ['作用域', '闭包', 'this'])
  const fast = studyRequest('我有基础，想学闭包，只有五分钟，先动手')?.plan
  assert.ok(fast)
  const steps = stepsFor(fast)
  assert.equal(steps.length, 1)
  assert.equal(steps[0]?.anchor, 'heading-9')
  assert.equal(fast.level, 'familiar')
  assert.equal(studyRequest('先看原理', undefined, undefined, fast)?.plan?.practice, false)
  assert.equal(studyRequest('我想学二分查找，怎么练？')?.plan?.practice, true)
  const easier = studyRequest('太难了', undefined, undefined, fast)?.plan
  assert.ok(easier)
  assert.equal(stepsFor(easier)[0]?.article.title, '作用域')
  assert.equal(studyRequest('我只有五分钟', undefined, undefined, easier)?.plan?.minutes, 5)
  assert.equal(studyRequest('我有基础，想学二分查找', undefined, undefined, fast)?.plan?.target, '/posts/algorithm/binary_search')
  assert.equal(studyRequest('继续上次的学习', undefined, fast)?.plan, fast)
  const next = studyRequest('接下来读什么？', '/posts/js_core/promise/')?.plan
  assert.ok(next)
  const related = stepsFor(next)
  assert.ok(related.some(s => s.article.path === '/posts/algorithm/stack_practice' && s.reason.includes('并发')))
  assert.ok(!related.some(s => s.article.title === 'Promise'))
  assert.equal(studyRequest('帮我制定 Rust 的学习路线')?.plan, undefined)
  assert.equal(studyRequest('为什么 Promise.then 比定时器早？'), undefined)
  assert.equal(studyRequest('带我探索 AI 工程'), undefined)
})

test('every selectable topic has a finite, unique route to published articles only', () => {
  for (const article of articles) {
    const steps = stepsFor({ ...preference(article.path), minutes: 60 })
    if (article.status !== 'published') { assert.deepEqual(steps, []); continue }
    assert.ok(steps.some(s => s.article.path === article.path))
    assert.ok(steps.length <= 5)
    assert.equal(new Set(steps.map(s => s.article.path)).size, steps.length)
    assert.ok(steps.every(s => s.article.status === 'published' && s.task))
  }
})

test('algorithm goals start at the series, with specific experiments and legacy plans still reachable', () => {
  const plan = studyRequest('我想学算法')?.plan
  assert.ok(plan)
  assert.equal(plan.target, '/posts/algorithm/divide-and-conquer')
  assert.deepEqual(stepsFor({ ...plan, minutes: 30 }).map(s => s.article.series?.topic), ['分治', '贪心', '回溯', '动态规划'])
  for (const topic of ['分治', '贪心', '回溯', '动态规划']) {
    const direct = studyRequest('我想学' + topic + '算法')?.plan
    assert.ok(direct)
    assert.equal(stepsFor(direct).find(step => step.relation === '重点')?.article.series?.topic, topic)
  }
  for (const [old, topic, section] of [['frequency_count', '频率计数', 'heading-30'], ['asymptotic_notation', '渐近记号', 'heading-31']]) {
    const resumed = studySchema.parse({ ...plan, target: '/posts/algorithm/' + old })
    assert.equal(resumed.target, '/posts/algorithm/algorithm_analysis')
    assert.equal(stepsFor(resumed)[1]?.article.path, '/posts/algorithm/hash')
    assert.equal(stepsFor(resumed)[0]?.anchor, section)
    const direct = studyRequest('我想学' + topic)?.plan
    assert.ok(direct)
    assert.equal(stepsFor(direct)[0]?.anchor, section)
  }
  assert.equal(studyRequest('我想学滑动窗口算法')?.plan?.target, '/posts/algorithm/sliding_window')
})
