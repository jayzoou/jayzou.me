import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { plan, stillCurrent } from './release/changes.mjs'
import { validateRelease, writeRelease } from './release/manifest.mjs'
import { checkHealth, promoteChecked, staticConfig } from './release/publish.mjs'
import { canRestore, checkPair, findRelease, forwardOnly, nextAttempt } from './deploy-jayzou-from-github.mjs'

const commit = 'a'.repeat(40)
const env = { GITHUB_SHA: commit, GITHUB_RUN_ID: '500', GITHUB_RUN_ATTEMPT: '1', GITHUB_RUN_NUMBER: '42' }
const version = 'a'.repeat(20)
const release = { site: 'blog', commit, runId: 500, attempt: 1, runNumber: 42, id: commit + '-500-1', knowledgeVersion: version }
const run = {
  id: 500, run_number: 42, run_attempt: 1, head_sha: commit, head_branch: 'main',
  path: '.github/workflows/check.yml', head_repository: { full_name: 'jayzoou/jayzou.me' },
  event: 'push', status: 'in_progress',
}
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'release-test-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  return dir
}

test('check and deployment scope distinguish production, tests, docs and shared inputs', () => {
  const skip = { check: false, publish: false }
  const testOnly = { check: true, publish: false }
  const both = { check: true, publish: true }
  for (const [path, blog, learn] of [
    ['learn/src/App.tsx', skip, both], ['learn/tests/project.spec.ts', skip, testOnly],
    ['learn/public-tests/visitor.spec.ts', skip, testOnly], ['learn/playwright.public.config.ts', skip, testOnly],
    ['pages/posts/ai/test.mdx', both, skip], ['server/src/server.ts', both, skip],
    ['src/component/ArticleLayout.css', both, skip], ['server/tests/test.ts', testOnly, skip],
    ['docs/ecs-deploy.md', skip, skip], ['learn/README.md', skip, skip],
    ['.github/workflows/learn.yml', skip, testOnly], ['.github/workflows/check.yml', testOnly, skip],
    ['.github/workflows/deploy.yml', testOnly, testOnly], ['scripts/release/changes.mjs', testOnly, testOnly],
    ['shared/experiments/Lab.tsx', both, both], ['shared/brand/tokens.css', both, both],
    ['shared/ai/ragLab.ts', both, both], ['package-lock.json', both, both],
  ]) {
    assert.deepEqual(plan('blog', [path]), blog, path)
    assert.deepEqual(plan('learn', [path]), learn, path)
  }
  for (const site of ['blog', 'learn']) assert.deepEqual(plan(site, ['learn/src/course.ts', 'src/App.tsx']), both)
})

test('a learning push does not invalidate a pending blog release, a later blog change does', t => {
  const dir = temp(t)
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  }).trim()
  git('init', '-q')
  for (const name of ['src', 'learn']) mkdirSync(join(dir, name))
  function add(path) {
    writeFileSync(join(dir, path), path)
    git('add', path)
    git('-c', 'user.name=CI', '-c', 'user.email=ci@example.test', '-c', 'commit.gpgsign=false', 'commit', '-qm', path)
    return git('rev-parse', 'HEAD')
  }
  const a = add('src/article.ts')
  const b = add('learn/lesson.ts')
  const c = add('src/next.ts')
  const cwd = process.cwd()
  try {
    process.chdir(dir)
    assert.ok(stillCurrent('blog', a, b))
    assert.ok(!stillCurrent('blog', a, c))
    assert.ok(stillCurrent('learn', b, c))
    assert.ok(!stillCurrent('learn', c, b))
  } finally { process.chdir(cwd) }
})

test('static and API archives share an identity, re-runs and unchanged knowledge are distinguished', t => {
  const dir = temp(t)
  for (const name of ['dist/posts', 'build/api/server/data', 'build/learn']) mkdirSync(join(dir, name), { recursive: true })
  const index = join(dir, 'dist/reading-index.json')
  writeFileSync(index, JSON.stringify({ version }))
  writeFileSync(join(dir, 'dist/posts/index.html'), 'posts')
  writeFileSync(join(dir, 'build/api/server/data/knowledge.json'), JSON.stringify({ version }))
  const first = writeRelease('blog', env, dir)
  const api = JSON.parse(readFileSync(join(dir, 'build/api/release.json'), 'utf8'))
  assert.deepEqual(first, api)
  const learn = writeRelease('learn', env, dir)
  assert.throws(() => validateRelease(learn, 'blog'))
  assert.throws(() => validateRelease({ ...api, id: '../old' }, 'blog'))
  const next = writeRelease('blog', { ...env, GITHUB_RUN_ATTEMPT: '2' }, dir)
  assert.throws(() => checkPair(next, next, api, { version }, { version }))
  assert.throws(() => checkPair(first, first, api, { version }, { version: 'other' }))
  assert.throws(() => checkHealth({ status: 'ok', knowledgeVersion: version, releaseId: first.id }, next))
  checkHealth({ status: 'ok', knowledgeVersion: version, releaseId: next.id }, next)
  const { routes } = staticConfig(join(dir, 'dist'))
  assert.ok(routes.some(route => route.dest === '/posts/index.html' && new RegExp(route.src).test('/posts/')))
  writeFileSync(index, JSON.stringify({ version: 'b'.repeat(20) }))
  assert.throws(() => writeRelease('blog', env, dir))
})

test('ECS verifies the check job, deployment and exact attempt before accepting a pending workflow', async () => {
  const jobs = [{ name: 'Lint, types, content and smoke', conclusion: 'success' },
    { name: 'deploy / Publish blog', status: 'in_progress' }]
  const get = async path => {
    if (path.includes('check.yml')) return { workflow_runs: [run] }
    if (path.endsWith('/jobs')) return { jobs }
    return { artifacts: [{ name: 'release-' + commit, digest: 'sha256:' + '0'.repeat(64), id: 1 }] }
  }
  assert.equal((await findRelease(get, commit, release)).artifact.id, 1)
  assert.equal(await findRelease(get, commit, { ...release, attempt: 2 }), null)
  jobs[0].conclusion = 'failure'
  assert.equal(await findRelease(get, commit, release), null)
  jobs[0].conclusion = 'success'
  jobs.pop()
  assert.equal(await findRelease(get, commit, release), null)
})

test('ECS rejects stale versions and restores only the known predecessor of a failed publish', async () => {
  const old = 'b'.repeat(40)
  assert.equal(await forwardOnly(async () => 'behind', old, release), false)
  assert.equal(await forwardOnly(async () => 'ahead', old, release), true)
  assert.equal(await forwardOnly(null, commit + '-500-2', release), false)
  assert.equal(await forwardOnly(null, release.id, release), false)
  const failed = { ...run, conclusion: 'failure' }
  assert.equal(canRestore(failed, release, old, { id: old }), true)
  assert.equal(canRestore({ ...failed, conclusion: 'success' }, release, old, { id: old }), false)
  assert.equal(canRestore(failed, release, old, { id: 'unknown' }), false)
  let record = nextAttempt(null, release.id, 0)
  assert.equal(nextAttempt(record, release.id, 1), null)
  record = nextAttempt(record, release.id, record.retryAfter)
  record = nextAttempt(record, release.id, record.retryAfter)
  assert.throws(() => nextAttempt(record, release.id, record.retryAfter))
  assert.equal(nextAttempt(record, 'new', 2).count, 1)
})

test('publish skips stale builds and recovers only a deployment that still owns the domain', async () => {
  let live = 'old'
  const switches = []
  const ops = {
    current: () => true, stage: () => 'new', active: () => live,
    promote(id) { live = id; switches.push(id) },
    verify() { throw new Error('unhealthy') },
    rollback(id) { live = id; switches.push(id) },
  }
  let checks = 0
  assert.equal(await promoteChecked({ ...ops, current: () => ++checks < 2 }), 'superseded')
  assert.deepEqual(switches, [])
  await assert.rejects(promoteChecked(ops), /unhealthy/)
  assert.deepEqual(switches, ['new', 'old'])
  await assert.rejects(promoteChecked({ ...ops, verify() { live = 'other'; throw new Error('changed') } }), /changed/)
  assert.equal(live, 'other')
  assert.equal(await promoteChecked({ ...ops, verify() {} }), 'published')
  assert.equal(live, 'new')
})
