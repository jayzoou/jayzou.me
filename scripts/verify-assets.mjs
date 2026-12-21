import { spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Supply stable offline responses for the homepage.
// Keep this fixture out of the deployable site.
const activityPath = '/api/activity'
const site = await mkdtemp(join(tmpdir(), 'jayzou-assets-'))
try {
  await cp('dist', site, { recursive: true })
  await mkdir(join(site, 'api'))
  await writeFile(join(site, activityPath), '[]', { flag: 'wx' })
  await writeFile(join(site, '/api/desk-weather'), 'null', { flag: 'wx' })
  console.log(`Offline verification with ${activityPath} = [] and no weather data`)
  const result = spawnSync('assettally', ['verify', site, ...process.argv.slice(2)], { stdio: 'inherit' })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
} finally {
  await rm(site, { recursive: true, force: true })
}
