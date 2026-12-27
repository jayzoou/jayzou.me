import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const shaPattern = /^[a-f0-9]{40}$/
export function validateRelease(value, site) {
  if (!['blog', 'learn'].includes(site) || value?.site !== site || !shaPattern.test(value.commit)
      || ![value.runId, value.attempt, value.runNumber].every(n => Number.isSafeInteger(n) && n > 0)
      || value.id !== [value.commit, value.runId, value.attempt].join('-')
      || (site === 'blog' && !/^[a-f0-9]{20}$/.test(value.knowledgeVersion))) {
    throw new Error('Invalid ' + site + ' release manifest')
  }
  return value
}

export function writeRelease(site, env = process.env, root = '.') {
  const directory = join(root, site === 'blog' ? 'dist' : 'build/learn')
  const commit = env.GITHUB_SHA
  const runId = Number(env.GITHUB_RUN_ID)
  const attempt = Number(env.GITHUB_RUN_ATTEMPT)
  const version = path => JSON.parse(readFileSync(join(root, path), 'utf8')).version
  const manifest = validateRelease({
    site, commit, runId, attempt, runNumber: Number(env.GITHUB_RUN_NUMBER),
    id: [commit, runId, attempt].join('-'), builtAt: new Date().toISOString(),
    knowledgeVersion: site === 'blog' ? version('dist/reading-index.json') : undefined,
  }, site)
  if (site === 'blog' && version('build/api/server/data/knowledge.json') !== manifest.knowledgeVersion) {
    throw new Error('Site and API knowledge versions differ')
  }
  const bytes = JSON.stringify(manifest) + '\n'
  writeFileSync(join(directory, 'release.json'), bytes)
  if (site === 'blog') writeFileSync(join(root, 'build/api/release.json'), bytes)
  return manifest
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(writeRelease(process.argv[2]))
}
