import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { parseEnv } from 'node:util'
import { readConfig } from '../server/src/config.ts'

const envFile = 'server/.env'
const fileEnv = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {}
const { HOST, PORT } = readConfig({ ...fileEnv, ...process.env })
const portCheck = createServer()
try {
  await once(portCheck.listen(PORT, HOST), 'listening')
} catch (error) {
  if (error.code !== 'EADDRINUSE') throw error
  console.error(`API port ${HOST}:${PORT} is in use. Stop the existing service or change PORT and AI_PROXY_TARGET.`)
  process.exit(1)
}
await once(portCheck.close(), 'close')

const knowledge = 'build/api/server/data/knowledge.json'
if (!existsSync(knowledge)) {
  const build = spawn(process.execPath, [process.env.npm_execpath, 'run', 'build:knowledge'], { stdio: 'inherit' })
  const [code] = await once(build, 'exit')
  if (code !== 0) process.exit(code ?? 1)
}

const children = [
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], { stdio: 'inherit' }),
  spawn(process.execPath, [`--env-file-if-exists=${envFile}`, '--import', 'tsx', '--watch', 'server/src/server.ts', knowledge], { stdio: 'inherit' }),
]

let stopping = false
function stop(code) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}

for (const child of children) {
  child.once('error', error => { console.error(error); stop(1) })
  child.once('exit', code => stop(code ?? 1))
}
process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))
