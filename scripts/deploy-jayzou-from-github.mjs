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
const shaPattern = /^[a-f0-9]{40}$/

export async function findRelease(get, sha) {
  const query = new URLSearchParams({ branch: 'main', head_sha: sha, per_page: '20' })
  const { workflow_runs: runs } = await get(`/actions/workflows/check.yml/runs?${query}`)
  const [run] = runs.filter(candidate => candidate.head_sha === sha && candidate.head_branch === 'main'
    && candidate.head_repository?.full_name === repository && ['push', 'workflow_dispatch'].includes(candidate.event))
    .sort((a, b) => b.run_number - a.run_number)
  if (!run || run.status !== 'completed' || run.conclusion !== 'success') return null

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

function versionIn(archive, member) {
  const body = execFileSync('/usr/bin/tar', ['-xOzf', archive, member], { encoding: 'utf8', timeout: 20_000 })
  const { version } = JSON.parse(body)
  if (typeof version !== 'string' || !version) throw new Error('构建产物缺少知识版本。')
  return version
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

async function mainSha() {
  const { object } = await gitJson(githubApi(), '/git/ref/heads/main')
  if (!shaPattern.test(object?.sha)) throw new Error('GitHub main 返回无效的提交 SHA。')
  return object.sha
}

async function tokenFromDisk() {
  const info = await stat(tokenPath)
  if (info.uid !== 0 || (info.mode & 0o077) || !info.isFile()) throw new Error('下载凭证需为 root 持有的私有文件。')
  const token = (await readFile(tokenPath, 'utf8')).trim()
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(token)) throw new Error('下载凭证格式无效。')
  return token
}

async function getAttempt(file) {
  try {
    return (await readFile(file, 'utf8')).trim()
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return ''
  }
}

async function deploy(probe) {
  const sha = await mainSha()
  if (!probe && basename(await realpath(join(root, 'current'))) === sha) return

  const api = githubApi(await tokenFromDisk())
  const release = await findRelease(path => gitJson(api, path), sha)
  if (!release) {
    if (probe) throw new Error('当前 main 还没有检查通过的发布。')
    return
  }

  const { run, artifact } = release
  const attempt = `${sha}:${run.id}.${run.run_attempt}`
  const attemptFile = join(state, 'last-attempt')
  if (!probe && await getAttempt(attemptFile) === attempt) return

  const work = await mkdtemp(join(root, '.github-release.'))
  try {
    const archive = join(work, 'release.zip')
    const apiArchive = join(work, `api-${sha}.tar.gz`)
    const siteArchive = join(work, `site-${sha}.tar.gz`)
    await downloadArchive(api, artifact, archive)
    unpackArtifact(archive, basename(apiArchive), apiArchive)
    unpackArtifact(archive, basename(siteArchive), siteArchive)
    const expected = versionIn(apiArchive, './server/data/knowledge.json')
    const site = versionIn(siteArchive, './reading-index.json')
    if (site !== expected) throw new Error('同批次的 API 包和静态包知识版本不一致。')
    const live = await fetch(`${readingIndexUrl}?release=${sha}`, { signal: AbortSignal.timeout(15_000) })
    if (!live.ok) throw new Error(`线上知识索引返回 HTTP ${live.status}。`)
    const { version } = await live.json()
    if (version !== expected) {
      const message = `等待静态站知识版本同步（发布包 ${expected}，线上 ${version}）。`
      if (probe) throw new Error(message)
      console.log(message)
      return
    }

    if (await mainSha() !== sha) {
      if (probe) throw new Error('验证期间 main 已更新，请重新预检。')
      return
    }
    if (probe) {
      console.log(`预检通过：${sha}，知识版本 ${expected}。`)
      return
    }

    // A failed switch is retried only with a new successful workflow run.
    const nextAttempt = `${attemptFile}.next`
    await writeFile(nextAttempt, `${attempt}\n`, { mode: 0o600 })
    await rename(nextAttempt, attemptFile)
    execFileSync('/usr/bin/timeout', ['--signal=TERM', '11m', '/usr/local/sbin/deploy-jayzou-api', apiArchive], {
      env: { ...process.env, JAYZOU_CHECK_INGRESS: '1' }, stdio: 'inherit',
    })
    console.log(`JAYZOU_DEPLOYED=${attempt}`)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  try {
    if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) throw new Error('用法：deploy-jayzou-from-github.mjs [--check]')
    await deploy(args[0] === '--check')
  } catch (error) {
    console.error(`ECS 发布失败：${error.message}`)
    process.exitCode = 1
  }
}
