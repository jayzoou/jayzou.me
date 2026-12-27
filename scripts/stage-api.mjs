import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { access, copyFile, cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const api = new URL('build/api/', root)
// TypeScript does not delete outputs of retired modules on incremental builds.
await rm(new URL('server/src/mock.js', api), { force: true })
// Only the CI packaging step can stamp a build with a verified run.
await rm(new URL('release.json', api), { force: true })
const project = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))
const runtimeDependencies = ['@ai-sdk/openai-compatible', '@hono/node-server', 'ai', 'hono', 'zod']
const dependencies = Object.fromEntries(runtimeDependencies.map(name => {
  if (!project.dependencies[name]) throw new Error(`Missing API dependency in package.json: ${name}`)
  return [name, project.dependencies[name]]
}))
const manifest = {
  name: project.name,
  version: project.version,
  private: true,
  type: project.type,
  scripts: { preinstall: project.scripts.preinstall, start: 'node server/src/server.js' },
  dependencies,
  engines: project.engines,
  packageManager: project.packageManager,
}

await access(new URL('server/data/knowledge.json', api))
// The exporter writes per-category shards next to the manifest. Stage a checked-in
// shard directory too when present, then verify every shard listed in the manifest.
if (existsSync(new URL('server/data/knowledge/', root))) {
  await cp(new URL('server/data/knowledge/', root), new URL('server/data/knowledge/', api), { recursive: true })
}
const knowledgeIndex = JSON.parse(await readFile(new URL('server/data/knowledge.json', api), 'utf8'))
await Promise.all(knowledgeIndex.shards.map(shard => access(new URL(`server/data/${shard.file}`, api))))
await mkdir(new URL('scripts/', api), { recursive: true })
// Tutors only read the same reviewed text snapshots shown in the lesson.
for (const course of ['rag', 'streaming', 'sdk', 'agent']) {
  const dir = 'pages/posts/ai/' + course + '/'
  await cp(new URL(dir, root), new URL(dir, api), {
    recursive: true, filter: source => !source.split('/').at(-1).includes('.') || source.endsWith('.txt'),
  })
}
await Promise.all([
  ...['.nvmrc', '.npmrc', 'scripts/check-env.mjs']
    .map(file => copyFile(new URL(file, root), new URL(file, api))),
  writeFile(new URL('package.json', api), JSON.stringify(manifest, null, 2) + '\n'),
  copyFile(new URL('server/data/profile.json', root), new URL('server/data/profile.json', api)),
])

// npm 10 keeps local workspaces as "extraneous" even after pruning the API graph.
// Give it only the root and installed registry packages for this standalone build.
const apiLock = JSON.parse(await readFile(new URL('package-lock.json', root), 'utf8'))
delete apiLock.packages[''].workspaces
for (const [path, entry] of Object.entries(apiLock.packages)) {
  if (path && (!path.startsWith('node_modules/') || entry.link)) delete apiLock.packages[path]
}
await writeFile(new URL('package-lock.json', api), JSON.stringify(apiLock))

// Let npm prune the root lock to the API graph without installing packages or reaching the registry.
const lock = spawnSync(process.execPath, [
  process.env.npm_execpath, 'install', '--package-lock-only', '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
], { cwd: api, stdio: 'inherit' })
if (lock.error) throw lock.error
if (lock.status !== 0) throw new Error('Could not derive the API lock from the root package-lock.json.')
