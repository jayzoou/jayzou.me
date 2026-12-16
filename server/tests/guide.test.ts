import test from 'node:test'
import assert from 'node:assert/strict'
import { guidePlan, limits, localRoute } from '../../shared/explore/guide.js'
import { createGuideTask } from '../../src/lib/explore/guideTask.js'
import { getSkillDestination, getSkillSelection } from '../../src/content/skills.js'
import { lessons } from '../../shared/explore/guide.js'

test('guide supports the two product routes and published skill links, rejecting arbitrary actions', () => {
  assert.deepEqual(localRoute('花五分钟带我了解这个网站是怎么做的'), ['eyes', 'curve', 'stream', 'guard'])
  assert.deepEqual(localRoute('我比较熟悉前端，想重点看看你的 AI 工程实现'), ['stream', 'retrieval', 'guard'])
  for (const lesson of Object.values(lessons)) {
    if ('topic' in lesson) {
      const topic = getSkillSelection(lesson.topic).topic
      assert.ok(topic && getSkillDestination(topic)?.path.startsWith('/posts/'))
    }
  }
  for (const steps of [[], ['reverse', 'reverse'], ['https://example.org'], ['eyes', 'reverse', 'curve', 'bend', 'stream', 'guard']]) {
    assert.equal(guidePlan.safeParse({ steps }).success, false)
  }
})

test('only the current guide step can commit, using a fresh revision and one shared experiment', () => {
  const task = createGuideTask(['eyes', 'reverse', 'guard'], 'isolated')
  assert.equal(task.advance('eyes'), false)
  assert.equal(task.apply('reverse', 0), false)
  assert.equal(task.apply('eyes', 0), true)
  assert.equal(task.apply('eyes', 0), false)
  assert.equal(task.advance('eyes'), true)
  assert.equal(task.apply('reverse', 0), false)
  assert.equal(task.apply('reverse', 1), true)
  assert.equal(task.lab('reverse')?.instance.snapshot().values.rotation, 0)
  task.advance('reverse')
  task.advance('guard', true)
  assert.equal(task.snapshot().status, 'complete')
  assert.equal(task.snapshot().actions, 2)
  assert.deepEqual(task.snapshot().receipts.map(r => r.skipped), [false, false, true])
})

test('pauses suspend task time, expired or exhausted tours cannot commit', () => {
  let clock = 0
  const task = createGuideTask(['eyes'], 'clock', () => clock)
  clock += 100
  task.pause()
  clock += limits.elapsed
  assert.equal(task.apply('eyes', 0), false)
  task.resume()
  assert.equal(task.remaining(), limits.elapsed - 100)
  clock += limits.elapsed
  assert.equal(task.apply('eyes', 0), false)
  assert.equal(task.snapshot().status, 'expired')
  const exhausted = createGuideTask(['curve'], 'budget')
  for (let i = 0; i < limits.actions; i++) assert.equal(exhausted.reserve('curve'), true)
  assert.equal(exhausted.apply('curve', 0), false)
  assert.equal(exhausted.lab('curve')?.instance.snapshot().revision, 0)
})
