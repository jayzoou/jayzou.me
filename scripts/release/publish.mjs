import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { currentOnMain } from './changes.mjs'
import { validateRelease } from './manifest.mjs'

const origins = { blog: 'https://www.jayzou.me', learn: 'https://learn.jayzou.me' }
const directory = 'build/release'
const output = join(directory, '.vercel/output')
const json = file => JSON.parse(readFileSync(file, 'utf8'))

export function staticConfig(root) {
  const routes = [
    { src: '/(release|reading-index)\\.json$', headers: { 'Cache-Control': 'no-store' }, continue: true },
    { src: '^/$', dest: '/index.html' },
  ]
  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith('/index.html')) continue
    const path = '/' + file.slice(0, -'/index.html'.length)
    const match = path.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')
    routes.push({ src: '^' + match + '$', status: 308, headers: { Location: path + '/' } },
      { src: '^' + match + '/$', dest: path + '/index.html' })
  }
  routes.push({ handle: 'filesystem' })
  return { version: 3, routes }
}

async function request(url, headers = {}) {
  const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(12_000) })
  if (!response.ok) throw new Error(new URL(url).pathname + ' HTTP ' + response.status)
  return response
}

export async function verifyStatic(origin, release, get = request) {
  const read = async path => (await get(origin + path + '?check=' + Date.now())).json()
  const live = validateRelease(await read('/release.json'), release.site)
  if (live.id !== release.id || live.knowledgeVersion !== release.knowledgeVersion) throw new Error('Unexpected live version')
  const blog = release.site === 'blog'
  if (blog && (await read('/reading-index.json')).version !== release.knowledgeVersion) throw new Error('Unexpected reading index')
  const pages = blog ? ['/', '/posts/', '/ask/'] : ['/', '/courses/reliable-chat/', '/concepts/context/', '/labs/stream/']
  await Promise.all(pages.map(async path => {
    const html = await (await get(origin + path)).text()
    const local = readFileSync(join(output, 'static', path, 'index.html'), 'utf8')
    const bundle = local.match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/)?.[1]
    const title = local.match(/<title>[^<]+<\/title>/)?.[0]
    if (!bundle || !title || !html.includes(title) || !html.includes(bundle)) throw new Error('Unexpected page ' + path)
    const script = await get(origin + bundle)
    if (!/javascript/.test(script.headers.get('content-type'))) throw new Error('Missing browser entry')
    await script.body?.cancel()
  }))
}

async function retry(task, timeout, delay = 5000) {
  const end = Date.now() + timeout
  for (;;) {
    try { return await task() } catch (error) {
      if (Date.now() >= end) throw error
      console.warn('Waiting for propagation:', error.message)
      await sleep(delay)
    }
  }
}

// Never roll back a newer deployment if the domain changed hands while verifying.
export async function promoteChecked({ current, active, stage, promote, verify, rollback }) {
  if (!await current()) return 'superseded'
  const previous = await active()
  const candidate = await stage()
  if (!await current()) return 'superseded'
  if (await active() !== previous) throw new Error('Production changed during staging')
  if (previous === candidate) throw new Error('No distinct rollback target')
  try {
    await promote(candidate)
    await verify(candidate)
    return 'published'
  } catch (error) {
    const live = await active()
    if (live === candidate) {
      await rollback(previous)
      if (await active() !== previous) throw new Error('Could not verify rollback', { cause: error })
    }
    throw error
  }
}

function vercel(args, token) {
  const result = spawnSync('vercel', [...args, '--yes', '--token', token], {
    cwd: directory, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', timeout: 300_000,
  })
  if (result.status !== 0) throw new Error('Vercel ' + args[0] + ' failed')
  return result.stdout.trim()
}

export function checkHealth(health, release) {
  if (health.status !== 'ok' || health.knowledgeVersion !== release.knowledgeVersion || health.releaseId !== release.id) {
    throw new Error('Waiting for paired API ' + release.id)
  }
}

export async function verifyBrowser(origin, site) {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(15_000)
    if (site === 'blog') {
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded' })
      await page.locator('#root[data-hydrated]').waitFor()
      await page.getByRole('link', { name: '问阿橘', exact: true }).click()
      await page.locator('#chat-input').waitFor()
    } else {
      await page.goto(origin + '/concepts/context/', { waitUntil: 'domcontentloaded' })
      await page.locator('#root[data-ready]').waitFor()
      await page.getByRole('button', { name: '带上上一轮' }).click()
      await page.getByRole('button', { name: '带上上一轮', pressed: true }).waitFor()
    }
    if (errors.length) throw new Error(errors.join('\n'))
  } finally { await browser.close() }
}

async function publish(site) {
  const { VERCEL_ORG_ID: orgId, VERCEL_PROJECT_ID: projectId, VERCEL_TOKEN: token,
    VERCEL_AUTOMATION_BYPASS_SECRET: bypass, GITHUB_SHA, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env
  const release = validateRelease(json(join(output, 'static/release.json')), site)
  if (release.commit !== GITHUB_SHA || release.runId !== Number(GITHUB_RUN_ID) || release.attempt !== Number(GITHUB_RUN_ATTEMPT)) {
    throw new Error('Artifact from a different run. Re-run all jobs to produce a new pair.')
  }
  if (!orgId || !projectId || !token) throw new Error('Missing Vercel configuration for ' + site)
  const origin = origins[site]
  writeFileSync(join(directory, '.vercel/project.json'), JSON.stringify({ orgId, projectId }))
  writeFileSync(join(output, 'config.json'), JSON.stringify(staticConfig(join(output, 'static'))))
  const api = path => retry(async () => {
    const res = await request('https://api.vercel.com/' + path + '?teamId=' + encodeURIComponent(orgId), { Authorization: 'Bearer ' + token })
    return res.json()
  }, 30_000)
  const active = async () => {
    const alias = await api('v4/aliases/' + new URL(origin).host)
    if (alias.projectId !== projectId || !/^dpl_[\w-]+$/.test(alias.deploymentId)) throw new Error('Unexpected production project')
    return alias.deploymentId
  }
  const result = await promoteChecked({
    current: () => currentOnMain(site, release.commit), active,
    async stage() {
      const url = new URL(vercel(['deploy', '--prebuilt', '--prod', '--skip-domain'], token))
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.vercel.app')) throw new Error('Unexpected staged URL')
      const staged = await api('v13/deployments/' + url.hostname)
      if (staged.projectId !== projectId || !/^dpl_[\w-]+$/.test(staged.id)) throw new Error('Unexpected staged project')
      const get = address => request(address, bypass ? { 'x-vercel-protection-bypass': bypass } : {})
      await retry(() => verifyStatic(url.origin, release, get), 60_000)
      return staged.id
    },
    promote: id => vercel(['promote', id], token),
    async verify(candidate) {
      await retry(() => verifyStatic(origin, release), 90_000)
      await retry(() => verifyBrowser(origin, site), 60_000)
      if (site === 'blog') await retry(async () => {
        const res = await request('https://myapi.jayzou.me/health?check=' + Date.now())
        checkHealth(await res.json(), release)
      }, 16 * 60_000, 15_000)
      if (await active() !== candidate) throw new Error('Domain changed while verifying')
    },
    rollback: id => vercel(['rollback', id], token),
  })
  console.log(site, release.id, result)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await publish(process.argv[2])
}
