import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { exploreSite, getSiteEntry, site, siteIds, readingTopics } from '../../shared/explore/site.js'
import { enabled, lessons } from '../../shared/explore/guide.js'
import { features } from '../../shared/explore/features.js'
import { getSkillDestination, getSkillSelection } from '../../src/content/skills.ts'
import { siteMatches } from '../src/siteContext.js'

test('site references resolve to existing sources, lessons, experiments and published reading', () => {
  assert.equal(getSiteEntry('__proto__'), undefined)
  assert.equal(getSiteEntry('../../server/.env'), undefined)
  for (const feature of features) assert.deepEqual(site[feature.id].target, { kind: 'feature', feature: feature.id })
  for (const id of siteIds) {
    const entry = site[id]
    assert.deepEqual(siteMatches(entry.question), [id])
    for (const path of entry.files) {
      assert.match(path, /^(?:(?:src|server\/src|shared|scripts)\/[\w/-]+\.(?:tsx?|mjs)|vite\.config\.ts)$/)
      assert.ok(existsSync(path), path)
    }
    for (const key of entry.related) assert.ok(getSiteEntry(key))
    for (const key of entry.lessons) {
      assert.ok(enabled(key))
      const step = lessons[key]
      if ('feature' in step) assert.equal(step.feature, id)
    }
    if (entry.target.kind === 'trace') assert.equal(entry.target.view, id)
  }
  const topics = readingTopics(['stream', ...site.stream.related])
  assert.deepEqual(topics, ['sse', 'rag', 'agent-mcp'])
  for (const id of topics) {
    const { topic } = getSkillSelection(id)
    assert.ok(topic && getSkillDestination(topic))
  }
})

test('site matching respects intent and separates implementation from general topics', () => {
  assert.deepEqual(siteMatches('为什么这只猫一直盯着我？'), ['interactive-cat'])
  assert.deepEqual(siteMatches('技能图谱是怎么画出来的？'), ['skill-connections'])
  assert.deepEqual(siteMatches('这个博客怎么实现 RAG？'), ['rag'])
  assert.deepEqual(siteMatches('这个网站的 Agent 如何调用工具？'), ['agent'])
  assert.deepEqual(siteMatches('本站 MDX 如何生成静态页面？'), ['article'])
  assert.deepEqual(siteMatches('如何实现一个输入框？'), [])
  assert.deepEqual(siteMatches('推荐你博客里关于架构的文章'), [])
})

test('site tool restricts actions and does not accept paths, script or parameter patches', async () => {
  const { siteInput, siteResult } = await import('../../shared/ai/siteTool.js')
  const { siteIntent } = await import('../src/siteContext.js')
  for (const value of [
    { topic: '__proto__', action: 'open' },
    { topic: 'overview', action: 'run' },
    { topic: 'rag', action: 'open', path: 'https://example.com' },
    { topic: 'interactive-cat', action: 'open', values: { rotation: 0 } },
  ]) assert.equal(siteInput.safeParse(value).success, false)
  assert.equal(siteResult.safeParse({ topic: 'input', action: 'open', related: ['bad'], explanation: '' }).success, false)
  assert.deepEqual(siteIntent('带我探索 5 分钟'), { topic: 'overview', action: 'guide' })
  assert.deepEqual(siteIntent('打开 RAG 检索实验'), { topic: 'rag', action: 'open' })
  assert.deepEqual(siteIntent('推荐相关主题', 'stream'), { topic: 'stream', action: 'related' })
  assert.equal(siteIntent('只解释小猫，不要打开实验'), undefined)
  assert.equal(siteIntent('推荐关于 RAG 的文章'), undefined)
})

test('overview follow-up offers new topics without repeating the four starter links', () => {
  const start = exploreSite({ topic: 'overview', action: 'open' })
  const more = exploreSite({ topic: 'overview', action: 'related' })
  assert.deepEqual(more.related, ['article', 'input', 'rag', 'agent'])
  assert.ok(more.related.every(id => !start.related.includes(id)))
  for (const topic of siteIds) {
    const { related } = exploreSite({ topic, action: 'related' })
    assert.ok(related.length <= 4 && !related.includes(topic))
    assert.equal(new Set(related).size, related.length)
  }
})
