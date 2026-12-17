import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

test('Agent tutorial matches the lab sources, run traces and acceptance records', () => {
  execFileSync(process.execPath,['scripts/agent-materials.mjs','--check'])
})
