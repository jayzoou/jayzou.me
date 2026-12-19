import { execFileSync } from 'node:child_process'
import { renameSync, rmSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { buildUses } from './lib/uses.mjs'

const { values: { local, ref } } = parseArgs({
  options: { local: { type: 'string' }, ref: { type: 'string' } },
})
const revision = /^[0-9a-f]{40}$/
if (ref !== undefined && !revision.test(ref)) throw Error('--ref 需要完整的 Git 提交号')

async function github(path) {
  const response = await fetch('https://api.github.com/repos/jayzoou/setup/' + path, {
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error(`GitHub ${response.status} · ${path}`)
  return response.json()
}

async function source() {
  if (local) {
    const git = (...args) => execFileSync('git', args, { cwd: local, encoding: 'utf8' })
    const commit = git('rev-parse', '--verify', (ref ?? 'HEAD') + '^{commit}').trim()
    return {
      commit, date: git('show', '-s', '--format=%cI', commit).trim(),
      read: path => git('show', commit + ':' + path),
    }
  }
  const { sha, commit } = await github('commits/' + (ref ?? 'main'))
  if (!revision.test(sha) || (ref && ref !== sha)) throw Error('无法核对 setup 提交号')
  return {
    commit: sha, date: commit.committer.date,
    async read(path) {
      const file = await github(`contents/${path}?ref=${sha}`)
      if (file.type !== 'file' || file.encoding !== 'base64') throw Error('无法读取 ' + path)
      return Buffer.from(file.content, 'base64').toString('utf8')
    },
  }
}

try {
  const { commit, date, read } = await source()
  const updated = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date(date))
  const data = await buildUses(read)
  const output = new URL('../src/content/uses.generated.json', import.meta.url)
  const temporary = new URL('uses.generated.' + process.pid + '.tmp', output)
  try {
    writeFileSync(temporary, JSON.stringify({ commit, updated, ...data }, null, 2) + '\n')
    renameSync(temporary, output)
  } finally {
    rmSync(temporary, { force: true })
  }
  console.log(`setup@${commit.slice(0, 7)} · ${data.groups.length} 个分类 · ${data.tools.length} 项工具 · ${updated}`)
} catch (error) {
  console.error('在用清单同步失败，保留原有数据。', error.message)
  process.exitCode = 1
}
