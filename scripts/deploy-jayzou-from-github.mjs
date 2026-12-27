import { validateRelease, shaPattern } from './release/manifest.mjs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, openSync, closeSync } from 'node:fs'
import { mkdtemp, readFile, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'

const repository = 'jayzoou/jayzou.me'
const root = '/srv/jayzou'
const state = '/var/lib/jayzou-deploy'
const tokenPath = '/etc/jayzou/github-artifact-token'
const readingIndexUrl = 'https://www.jayzou.me/reading-index.json'
const manifestUrl = 'https://www.jayzou.me/release.json'

export async function findRelease(get, sha, expected) {
  const query = new URLSearchParams({ branch: 'main', head_sha: sha, per_page: '20' })
  const { workflow_runs: runs } = await get(`/actions/workflows/check.yml/runs?${query}`)
  const [run] = runs.filter(candidate => candidate.head_sha === sha && candidate.head_branch === 'main'
    && candidate.head_repository?.full_name === repository && ['push', 'workflow_dispatch'].includes(candidate.event))
    .sort((a, b) => b.run_number - a.run_number)
  if (!run) return null
  if (expected && (run.id !== expected.runId || run.run_number !== expected.runNumber || run.run_attempt !== expected.attempt)) return null
  // The publish job waits for ECS. Require its prerequisite check to have already succeeded.
  if (expected && run.status === 'in_progress') {
    const { jobs } = await get('/actions/runs/' + run.id + '/attempts/' + run.run_attempt + '/jobs')
    if (!jobs.some(job => job.name === 'Lint, types, content and smoke' && job.conclusion === 'success')
      || !jobs.some(job => job.name.endsWith('Publish blog') && job.status === 'in_progress')) return null
  } else if (run.status !== 'completed' || run.conclusion !== 'success') return null

  const name = `release-${sha}`
  const { artifacts } = await get(`/actions/runs/${run.id}/artifacts?name=${name}`)
  const artifact = artifacts.find(candidate => candidate.name === name && !candidate.expired)
  if (!artifact || !/^sha256:[a-f0-9]{64}$/.test(artifact.digest)) {
    throw new Error('该次检查缺少可验证的发布产物。')
  }
  return { run, artifact }
}

export async function downloadArchive(api, artifact, file, download = fetch) {
  const redirect = await api(`/actions/artifacts/${artifact.id}/zip`, 'manual')
  const location = redirect.headers.get('location')
  if (redirect.status !== 302 || !location) throw new Error(`GitHub 未返回下载地址（HTTP ${redirect.status}）。`)
  const url = new URL(location)
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('GitHub 下载地址无效。')
  const response = await download(url, { redirect: 'error', signal: AbortSignal.timeout(90_000) })
  if (!response.ok || !response.body) throw new Error(`发布包下载失败（HTTP ${response.status}）。`)
  await pipeline(Readable.fromWeb(response.body), createWriteStream(file, { mode: 0o600 }))
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(file)) digest.update(chunk)
  if (artifact.digest !== `sha256:${digest.digest('hex')}`) throw new Error('发布包 SHA-256 校验失败。')
}

function unpackArtifact(archive, name, destination) {
  const extract = 'import shutil, sys, zipfile\nwith zipfile.ZipFile(sys.argv[1]) as archive:\n    with archive.open(sys.argv[2]) as entry:\n        shutil.copyfileobj(entry, sys.stdout.buffer)'
  const fd = openSync(destination, 'wx', 0o600)
  try {
    execFileSync('/usr/bin/python3', ['-c', extract, archive, name], { stdio: ['ignore', fd, 'inherit'], timeout: 20_000 })
  } finally {
    closeSync(fd)
  }
}

function jsonIn(archive, member) {
  return JSON.parse(execFileSync('/usr/bin/tar', ['-xOzf', archive, member], { encoding: 'utf8', timeout: 20_000 }))
}

function githubApi(token) {
  return (path, redirect = 'error') => fetch(`https://api.github.com/repos/${repository}${path}`, {
    redirect, signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}

async function gitJson(api, path) {
  const response = await api(path)
  if (!response.ok) throw new Error(`GitHub API 返回 HTTP ${response.status}。`)
  return response.json()
}


async function tokenFromDisk() {
  const info = await stat(tokenPath)
  if (info.uid !== 0 || (info.mode & 0o077) || !info.isFile()) throw new Error('下载凭证需为 root 持有的私有文件。')
  const token = (await readFile(tokenPath, 'utf8')).trim()
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) throw new Error('下载凭证格式无效。')
  return token
}

async function optionalJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return null
  }
}

async function liveJson(url) {
  const response = await fetch(url + '?check=' + Date.now(), {
    redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { 'Cache-Control': 'no-cache' },
  })
  if (url === manifestUrl && response.status === 404) return null
  if (!response.ok) throw new Error('线上版本检查失败 HTTP ' + response.status)
  return response.json()
}

async function liveBlog() {
  const data = await liveJson(manifestUrl)
  if (!data) return null
  const target = validateRelease(data, 'blog')
  if ((await liveJson(readingIndexUrl)).version !== target.knowledgeVersion) {
    throw new Error('静态站索引与发布清单尚未同步。')
  }
  return target
}

export function checkPair(target, site, api, index, knowledge) {
  for (const value of [site, api]) {
    validateRelease(value, 'blog')
    if (value.id !== target.id || value.runNumber !== target.runNumber || value.knowledgeVersion !== target.knowledgeVersion) {
      throw new Error('发布清单不匹配。')
    }
  }
  if (index.version !== target.knowledgeVersion || knowledge.version !== target.knowledgeVersion) {
    throw new Error('同批次的 API 包和静态包知识版本不一致。')
  }
}

export async function forwardOnly(compare, previous, target) {
  const current = previous.split('-')[0]
  if (!shaPattern.test(current)) throw new Error('无效的已部署版本。')
  if (previous === target.id) return false
  if (current === target.commit) {
    const [, runId, attempt] = previous.split('-')
    return !runId || target.runId > Number(runId) || (target.runId === Number(runId) && target.attempt > Number(attempt))
  }
  return (await compare(current, target.commit)) === 'ahead'
}

export function nextAttempt(record, id, now) {
  const count = record?.id === id ? record.count : 0
  if (count >= 3) throw new Error('切换已连续失败三次，等待下一次发布。')
  if (count && now < record.retryAfter) return null
  return { id, count: count + 1, retryAfter: now + (count + 1) * 120_000 }
}

// A stale CDN response alone must never authorize a downgrade.
export function canRestore(run, current, previous, target) {
  return run.path === '.github/workflows/check.yml' && run.head_branch === 'main'
    && run.head_repository?.full_name === repository && run.head_sha === current.commit
    && run.id === current.runId && run.run_attempt === current.attempt
    && ['failure', 'cancelled', 'timed_out'].includes(run.conclusion)
    && (target ? previous === target.id : shaPattern.test(previous))
}

async function restoreAfterFailure(get, target, probe) {
  const current = await optionalJson(join(root, 'current/api/release.json'))
  if (!current) return false
  const previous = basename(await realpath(join(root, 'previous')))
  const run = await get('/actions/runs/' + current.runId + '/attempts/' + current.attempt)
  if (!canRestore(run, current, previous, target)) return false
  const old = await optionalJson(join(root, 'previous/api/server/data/knowledge.json'))
  if (!old || old.version !== (await liveJson(readingIndexUrl)).version) return false
  if (!probe) switchApi('--restore-previous', previous)
  return true
}

function switchApi(file, id) {
  execFileSync('/usr/bin/timeout', ['--signal=TERM', '11m', '/usr/local/sbin/deploy-jayzou-api', file], {
    env: { ...process.env, JAYZOU_CHECK_INGRESS: '1', JAYZOU_RELEASE: id }, stdio: 'inherit',
  })
}

async function deploy(probe) {
  const target = await liveBlog()
  const current = basename(await realpath(join(root, 'current')))
  if (!probe && target?.id === current) return
  const api = githubApi(await tokenFromDisk())
  const get = path => gitJson(api, path)
  const compare = async (a, b) => (await gitJson(githubApi(), '/compare/' + a + '...' + b + '?per_page=1')).status
  if (!target || (target.id !== current && !await forwardOnly(compare, current, target))) {
    if (await restoreAfterFailure(get, target, probe)) return
    if (probe) throw new Error('线上博客没有可用的新发布清单。')
    return
  }
  const sha = target.commit
  const marker = join(state, 'attempt.json')
  const attempt = probe ? null : nextAttempt(await optionalJson(marker), target.id, Date.now())
  if (!probe && !attempt) return
  const release = await findRelease(get, sha, target)
  if (!release) throw new Error('本次博客构建未通过检查或已失效。')
  if (!['ahead', 'identical'].includes(await compare(sha, 'main'))) throw new Error('发布提交不属于 main。')
  const work = await mkdtemp(join(root, '.github-release.'))
  try {
    const archive = join(work, 'release.zip')
    const apiArchive = join(work, 'api-' + sha + '.tar.gz')
    const siteArchive = join(work, 'site-' + sha + '.tar.gz')
    await downloadArchive(api, release.artifact, archive)
    unpackArtifact(archive, basename(apiArchive), apiArchive)
    unpackArtifact(archive, basename(siteArchive), siteArchive)
    checkPair(target, jsonIn(siteArchive, './release.json'), jsonIn(apiArchive, './release.json'),
      jsonIn(siteArchive, './reading-index.json'), jsonIn(apiArchive, './server/data/knowledge.json'))
    if ((await liveBlog())?.id !== target.id) throw new Error('预检期间博客已更新。')
    if (probe) return console.log('预检通过 ' + target.id)
    await writeFile(marker + '.next', JSON.stringify(attempt), { mode: 0o600 })
    await rename(marker + '.next', marker)
    switchApi(apiArchive, target.id)
    await rm(marker, { force: true })
    console.log('JAYZOU_DEPLOYED=' + target.id)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  try {
    if (args.length === 2 && args[0] === '--confirm') {
      const live = await liveBlog()
      if (live ? live.id !== args[1] : !shaPattern.test(args[1])) throw new Error('切换前博客发布版本已更新。')
    } else {
      if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) throw new Error('用法：deploy-jayzou-from-github.mjs [--check]')
      await deploy(args[0] === '--check')
    }
  } catch (error) {
    console.error('ECS 发布失败：' + error.message)
    process.exitCode = 1
  }
}
