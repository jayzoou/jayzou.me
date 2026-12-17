import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { downloadArchive, findRelease } from './deploy-jayzou-from-github.mjs'

const sha = 'a'.repeat(40)
const ready = {
  id: 42, run_number: 42, run_attempt: 1, head_sha: sha, head_branch: 'main',
  head_repository: { full_name: 'jayzoou/jayzou.me' },
  event: 'push', status: 'completed', conclusion: 'success',
}
const bytes = Buffer.from('the exact GitHub ZIP')
const digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex')

test('ECS uses the newest successful check for the exact main commit, never an older pass after a failure', async () => {
  const older = { ...ready, id: 41, run_number: 41 }
  let calls = 0
  const release = await findRelease(async path => {
    calls += 1
    if (path.startsWith('/actions/workflows/check.yml/runs?')) {
      assert.match(path, new RegExp('head_sha=' + sha))
      return { workflow_runs: [older, { ...ready, conclusion: 'failure' }] }
    }
    assert.fail('an unsuccessful current check must not download artifacts')
  }, sha)
  assert.equal(release, null)
  assert.equal(calls, 1)

  const artifact = { id: 105, name: 'release-' + sha, expired: false, digest }
  const selected = await findRelease(async path => {
    if (path.startsWith('/actions/workflows/check.yml/runs?')) {
      return { workflow_runs: [{ ...ready, head_sha: 'b'.repeat(40) }, ready] }
    }
    assert.equal(path, '/actions/runs/42/artifacts?name=release-' + sha)
    return { artifacts: [{ ...artifact, id: 104, expired: true }, artifact] }
  }, sha)
  assert.deepEqual(selected, { run: ready, artifact })
})

test('ECS downloads via the signed address without forwarding credentials and rejects altered bytes', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'jayzou-artifact-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const artifact = { id: 105, digest }
  const api = async (path, redirect) => {
    assert.equal(path, '/actions/artifacts/105/zip')
    assert.equal(redirect, 'manual')
    return new Response(null, { status: 302, headers: { location: 'https://artifacts.example.test/signed' } })
  }
  const archive = join(dir, 'verified.zip')
  await downloadArchive(api, artifact, archive, async (url, options) => {
    assert.equal(url.hostname, 'artifacts.example.test')
    assert.equal(options.headers, undefined)
    return new Response(bytes)
  })
  assert.deepEqual(await readFile(archive), bytes)
  await assert.rejects(
    downloadArchive(api, artifact, join(dir, 'altered.zip'), async () => new Response('altered')),
    /SHA-256/,
  )
})
