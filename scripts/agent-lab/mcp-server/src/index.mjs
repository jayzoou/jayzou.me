#!/usr/bin/env node
import { realpath, lstat, readdir, readFile } from 'node:fs/promises'
import { resolve, relative, join, extname } from 'node:path'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const rootArg = process.argv.indexOf('--root')
const rootInput = rootArg >= 0 ? process.argv[rootArg + 1] : undefined
if (!rootInput) {
  console.error('usage: frontend-repo-tools --root <repo-directory>')
  process.exit(1)
}
const root = resolve(rootInput)
const rootStat = await lstat(root).catch(() => null)
if (!rootStat?.isDirectory() || rootStat.isSymbolicLink()) {
  console.error('root must be a real directory (symlinks rejected)')
  process.exit(1)
}
const rootReal = await realpath(root)

// 路径归属按路径段判断，不做字符串前缀匹配；符号链接一律拒绝。
async function insideRoot(target) {
  const real = await realpath(target).catch(() => null)
  if (!real) return null
  const rel = relative(rootReal, real)
  if (rel === '' || rel.startsWith('..') || resolve(rel) === rel) return null
  return real
}

const fail = (code, message) => ({
  content: [{ type: 'text', text: JSON.stringify({ ok: false, code, message }) }],
  isError: true,
})
const ok = data => ({ content: [{ type: 'text', text: JSON.stringify({ ok: true, ...data }) }] })

const server = new McpServer({ name: 'frontend-repo-tools', version: '0.1.0' })

server.registerTool('analyzePackageJson', {
  description: 'Read-only analysis of the configured repository root package.json: dependency counts, limited entries and script names. Never runs scripts.',
  inputSchema: z.object({}),
}, async () => {
  const target = await insideRoot(join(rootReal, 'package.json'))
  if (!target) return fail('PACKAGE_JSON_NOT_FOUND', 'root package.json missing or outside root')
  const raw = await readFile(target, 'utf8')
  let manifest
  try { manifest = JSON.parse(raw) } catch {
    return fail('INVALID_PACKAGE_JSON', 'root package.json is not valid JSON; dependency counts are unknown, not zero')
  }
  const deps = Object.entries(manifest.dependencies ?? {})
  const devDeps = Object.entries(manifest.devDependencies ?? {})
  return ok({
    name: manifest.name ?? null,
    depsCount: deps.length,
    devDepsCount: devDeps.length,
    deps: Object.fromEntries(deps.slice(0, 20)),
    devDeps: Object.fromEntries(devDeps.slice(0, 20)),
    scripts: Object.keys(manifest.scripts ?? {}),
    truncated: deps.length > 20 || devDeps.length > 20,
  })
})

server.registerTool('listComponents', {
  description: 'Scan src/components under the configured root for .tsx/.jsx/.vue candidates. Skips tests, stories and symlinks. Returns scope, candidates and truncation flags; absence of the directory is reported, not interpreted as zero components.',
  inputSchema: z.object({}),
}, async () => {
  const scopeDir = join(rootReal, 'src', 'components')
  const scopeStat = await lstat(scopeDir).catch(() => null)
  if (!scopeStat?.isDirectory()) {
    return ok({ scope: 'src/components', exists: false, candidates: [], scannedEntries: 0, truncated: false })
  }
  const candidates = []
  let scannedEntries = 0
  let truncated = false
  const walk = async (dir, depth) => {
    if (depth > 4 || truncated) return
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (scannedEntries >= 200) { truncated = true; return }
      scannedEntries++
      const full = join(dir, entry.name)
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) { await walk(full, depth + 1); continue }
      if (!['.tsx', '.jsx', '.vue'].includes(extname(entry.name))) continue
      if (/\.(test|stories|spec)\./.test(entry.name)) continue
      if (candidates.length >= 50) { truncated = true; continue }
      candidates.push(relative(rootReal, full))
    }
  }
  await walk(scopeDir, 0)
  return ok({ scope: 'src/components', exists: true, candidates, scannedEntries, truncated })
})

await server.connect(new StdioServerTransport())
console.error('frontend-repo-tools listening on stdio, root=' + rootReal)