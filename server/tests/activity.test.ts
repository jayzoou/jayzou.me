import test from 'node:test'
import assert from 'node:assert/strict'
import { createProjectFeed } from '../src/activity.js'
import { githubOwner } from '../../shared/activity.js'

const now = Date.parse('2026-05-01T12:00:00Z')
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
const repo = (name: string) => ({
  name, full_name: githubOwner + '/' + name, private: false, fork: false,
  created_at: ago(50_000), pushed_at: ago(60),
})
const push = (name: string, minutes: number) => ({
  actor: { login: githubOwner }, type: 'PushEvent', public: true, repo: { name: githubOwner + '/' + name },
  created_at: ago(minutes), payload: { message: 'do not display', ref: 'internal-branch' },
})

test('activity shows only public owned projects and combines a day of pushes without copying payloads', async () => {
  const repos = [repo('blog'), repo('tools'), { ...repo('new'), created_at: ago(70) },
    { ...repo('hidden'), private: true }, { ...repo('copy'), fork: true }, repo('..'), repo('evil/url'),
    { ...repo('other'), full_name: 'other/other' }, { ...repo('old'), pushed_at: ago(49_000) }]
  const actions = [push('blog', 40), push('blog', 2000), push('hidden', 5), push('removed', 2),
    { ...push('blog', 3), public: false }, { ...push('blog', 4), actor: { login: 'other' } },
    push('blog', 15), push('new', 45), push('tools', 2), { ...push('tools', 10), type: 'ReleaseEvent' }]
  const feed = createProjectFeed(async url => Response.json(String(url).includes('/repos?') ? repos : actions), () => now)
  assert.deepEqual(await feed(), [
    { kind: 'release', repo: 'tools', at: Date.parse(ago(10)) },
    { kind: 'push', repo: 'blog', at: Date.parse(ago(15)), pushes: 2 },
    { kind: 'created', repo: 'new', at: Date.parse(ago(70)) },
  ])
})

test('feed shares work, respects GitHub polling intervals and fails closed on loss of the public list', async () => {
  let calls = 0
  let time = now
  const feed = createProjectFeed(async url => {
    calls++
    if (String(url).includes('/events/')) return Response.json({}, { status: 403, headers: { 'x-poll-interval': '600' } })
    if (time > now) throw new Error('network unavailable')
    return Response.json([repo('site')])
  }, () => time)
  const [first, second] = await Promise.all([feed(), feed()])
  assert.deepEqual(first, [{ kind: 'updated', repo: 'site', at: Date.parse(ago(60)) }])
  assert.deepEqual(first, second)
  time += 301_000
  assert.deepEqual(await feed(), first)
  assert.equal(calls, 2)
  time += 300_000
  assert.deepEqual(await feed(), [])
  assert.equal(calls, 4)
})
