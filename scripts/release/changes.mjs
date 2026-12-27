import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const shared = /^(shared\/(ai|brand|experiments)\/|package(-lock)?\.json$|\.nvmrc$|\.npmrc$|postcss\.config\.mjs$)/
const tools = /^(scripts\/(release\/|import-boundaries|check-env\.mjs)|\.github\/workflows\/deploy\.yml$|eslint\.config\.js$|tsconfig\.base\.json$)/
const checks = /^(tests\/|server\/tests\/|learn\/(?:tests\/|public-tests\/|playwright\.public\.config\.ts$)|scripts\/(check-|verify-|deploy-|jayzou-api-deploy\.)|(.+\/)?(playwright\.config\.ts|tsconfig[^/]*\.json)$)|\.test\.(ts|mjs)$/

export function plan(site, paths) {
  if (!['blog', 'learn'].includes(site)) throw new Error('Unknown site')
  let check = false
  for (const path of paths) {
    if (/^(docs\/|\.vscode\/|\.github\/(?!workflows\/))/.test(path) || /(^|\/)(README|AGENTS)\.md$/.test(path)) continue
    if (tools.test(path)) { check = true; continue }
    const learn = /^(learn\/|\.github\/workflows\/learn\.yml$)/.test(path)
    if (!shared.test(path) && learn !== (site === 'learn')) continue
    check = true
    if (!checks.test(path) && !path.startsWith('.github/')) return { check, publish: true }
  }
  return { check, publish: false }
}

const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).trimEnd()
export function changes(from, to) {
  // Count both sides of moves, including moves between the two applications.
  return git(['diff', '--name-only', '--no-renames', '-z', from, to, '--']).split('\0').filter(Boolean)
}

export function stillCurrent(site, commit, head) {
  if (git(['merge-base', commit, head]) !== commit) return false
  return !plan(site, changes(commit, head)).publish
}

export function currentOnMain(site, commit) {
  execFileSync('git', ['fetch', '--quiet', '--no-tags', 'https://github.com/jayzoou/jayzou.me.git', 'refs/heads/main'], { timeout: 30_000 })
  return stillCurrent(site, commit, 'FETCH_HEAD')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { BEFORE, GITHUB_EVENT_NAME: event, GITHUB_OUTPUT: output, GITHUB_SHA: sha } = process.env
  const site = process.argv[2]
  let result = { check: true, publish: true }
  if (process.argv[3] === '--eligible') {
    // A slow, obsolete build must not displace a newer pending deployment.
    result = { publish: currentOnMain(site, sha) }
  } else if (event !== 'workflow_dispatch' && BEFORE && !/^0+$/.test(BEFORE)) {
    try {
      result = plan(site, changes(BEFORE, sha))
    } catch {
      console.warn('Base unavailable. Running a full check for this site.')
    }
  }
  if (event === 'pull_request' || process.env.GITHUB_REF !== 'refs/heads/main') result.publish = false
  for (const [key, value] of Object.entries(result)) appendFileSync(output, key + '=' + value + '\n')
}
