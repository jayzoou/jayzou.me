import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

const home = resolve(process.env.CODEX_HOME || join(homedir(), '.codex'))
const file = join(home, 'hooks.json')
const folder = join(home, 'jayzou-presence')
const runner = join(folder, 'report.mjs')
const remove = process.argv[2] === '--remove'
if (process.argv.length > (remove ? 3 : 2)) throw new Error('Usage: npm run codex:presence [-- --remove]')
const events = ['UserPromptSubmit', 'PreToolUse', 'Stop', 'Interrupt', 'SessionEnd']
const quote = text => "'" + text.replaceAll("'", "'\\''") + "'"
// Use a stable absolute executable rather than the active project's PATH.
const node = ['/opt/homebrew/opt/node@22/bin/node', '/opt/homebrew/bin/node', '/usr/local/bin/node']
  .find(path => existsSync(path) && realpathSync(path) === realpathSync(process.execPath)) ?? process.execPath
const command = quote(node) + ' ' + quote(runner)

function atomicWrite(path, contents) {
  const temp = path + '.' + randomUUID()
  writeFileSync(temp, contents, { mode: 0o600, flag: 'wx' })
  renameSync(temp, path)
}

if (existsSync(file) && !lstatSync(file).isFile()) throw new Error('Expected hooks.json to be a regular file')
const config = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid hooks.json')
config.hooks ??= {}
if (typeof config.hooks !== 'object' || Array.isArray(config.hooks)) throw new Error('Invalid hooks object')
for (const name of events) {
  const groups = config.hooks[name] ?? []
  if (!Array.isArray(groups)) throw new Error('Invalid hook group: ' + name)
  const preserved = groups.filter(group => !(group.hooks?.length === 1
    && group.hooks[0].type === 'command' && group.hooks[0].command === command))
  if (!remove) {
    const handler = { type: 'command', command, timeout: 2 }
    if (name === 'PreToolUse') handler.async = true
    preserved.push({ hooks: [handler] })
  }
  if (preserved.length) config.hooks[name] = preserved
  else delete config.hooks[name]
}
const enabled = join(folder, 'enabled')
if (!remove) {
  mkdirSync(join(folder, 'active'), { recursive: true, mode: 0o700 })
  // Only a deliberate install updates the user hook. A git pull cannot change it.
  atomicWrite(runner, readFileSync(new URL('./codex-presence.mjs', import.meta.url)))
  atomicWrite(enabled, '')
} else if (existsSync(enabled)) {
  unlinkSync(enabled)
}
if (!remove || existsSync(file)) atomicWrite(file, JSON.stringify(config, null, 2) + '\n')
console.log(remove ? '已取消注册工作状态 Hook。' : '已注册工作状态 Hook。请在 Codex 的 /hooks 中检查并信任。')
