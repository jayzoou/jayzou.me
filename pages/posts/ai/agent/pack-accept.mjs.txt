import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const LAB = import.meta.dirname
const serverDir = join(LAB, 'mcp-server')
const cache = join(LAB, '../../node_modules/.cache/agent-lab')
const clean = join(cache, 'clean-install')
const demoRoot = join(LAB, 'fixtures/demo-repo')
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

await mkdir(clean, { recursive: true })
const dryRun = JSON.parse(run('npm', ['pack', '--dry-run', '--json'], serverDir))
const files = dryRun[0].files.map(f => f.path)
const tgzName = dryRun[0].filename
run('npm', ['pack', '--pack-destination', cache], serverDir)
run('npm', ['init', '-y'], clean)
run('npm', ['install', '--no-audit', '--no-fund', join(cache, tgzName)], clean)
const installedEntry = join(clean, 'node_modules/frontend-repo-tools/src/index.mjs')
const installedManifest = JSON.parse(await readFile(join(clean, 'node_modules/frontend-repo-tools/package.json'), 'utf8'))

const client = new Client({ name: 'pack-smoke', version: '0.0.0' })
await client.connect(new StdioClientTransport({ command: process.execPath, args: [installedEntry, '--root', demoRoot], stderr: 'inherit' }))
const tools = (await client.listTools()).tools.map(t => t.name)
const result = JSON.parse((await client.callTool({ name: 'analyzePackageJson', arguments: {} })).content[0].text)
await client.close()

let inspector = { attempted: true, ok: false }
try {
  const out = run('npx', ['--yes', '@modelcontextprotocol/inspector', '--cli', process.execPath, installedEntry, '--root', demoRoot, '--method', 'tools/list'], clean)
  inspector = { attempted: true, ok: out.includes('analyzePackageJson'), output: out.slice(0, 400) }
} catch (error) {
  inspector = { attempted: true, ok: false, reason: String(error.message).slice(0, 300) }
}

const record = {
  ranAt: new Date().toISOString(),
  tarball: tgzName,
  packFiles: files,
  packContainsOnlySrc: files.includes('src/index.mjs') && files.every(f => f === 'package.json' || f.startsWith('src/')),
  installedVersion: installedManifest.version,
  installedBin: installedManifest.bin,
  installedSmoke: { tools, depsCount: result.depsCount },
  inspector,
  published: false,
}
await writeFile(join(LAB, 'results/pack-acceptance.json'), JSON.stringify(record, null, 2))
console.log(JSON.stringify(record, null, 2))