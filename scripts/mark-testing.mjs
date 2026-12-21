import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { testingActive } from '../server/src/deskTasks.ts'

// Run first in an && chain so the parent shell lives for the entire command.
if (!process.env.CI && process.env.BLOG_TASKS !== 'false' && process.ppid > 1) {
  const folder = resolve('build/.desk-tests')
  try {
    await mkdir(folder, { recursive: true, mode: 0o700 })
    await testingActive(folder)
    await writeFile(resolve(folder, 'testing-' + process.ppid), '', { flag: 'wx', mode: 0o600 })
  } catch { /* A read-only checkout must still be able to run tests. */ }
}
