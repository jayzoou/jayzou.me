import { spawnSync } from 'node:child_process'
import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { codexWorking } from '../server/src/codexPresence.ts'
import { mediaControlPath } from '../server/src/neteaseMusic.ts'
import { publisherPublicKey } from '../server/src/presenceKey.ts'
import { publish } from './codex-publisher.mjs'

const label = 'me.jayzou.codex-presence'
const folder = join(homedir(), 'Library', 'Application Support', label)
const keyPath = join(folder, 'private.pem')
const agents = join(homedir(), 'Library', 'LaunchAgents')
const plist = join(agents, label + '.plist')
const job = 'gui/' + process.getuid()
const hooks = resolve(process.env.CODEX_HOME || join(homedir(), '.codex'), 'jayzou-presence')
const launch = (...args) => spawnSync('/bin/launchctl', args, { stdio: 'ignore' }).status === 0
const loaded = () => launch('print', job + '/' + label)

function write(path, content) {
  const tmp = path + '.new-' + process.pid
  writeFileSync(tmp, content, { mode: 0o600, flag: 'wx' })
  renameSync(tmp, path)
}

function privateKey() {
  const stat = lstatSync(keyPath)
  if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077) throw new Error('私钥权限必须是 0600')
  return createPrivateKey(readFileSync(keyPath))
}

function publicKey(key) {
  return createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64')
}

function prepare() {
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  if (!lstatSync(folder).isDirectory()) throw new Error('同步目录异常')
  chmodSync(folder, 0o700)
  if (!existsSync(keyPath)) {
    const { privateKey } = generateKeyPairSync('ed25519')
    writeFileSync(keyPath, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600, flag: 'wx' })
  }
  console.log('验签公钥（仅此值可放入 server/src/presenceKey.ts）')
  console.log(publicKey(privateKey()))
}

function stop() {
  if (loaded() && !launch('bootout', job + '/' + label)) throw new Error('未能停止登录任务')
  if (existsSync(plist)) unlinkSync(plist)
}

async function enable(withMusic) {
  const key = privateKey()
  if (publicKey(key) !== publisherPublicKey) throw new Error('请先部署这台 Mac 对应的验签公钥')
  const working = await codexWorking(hooks)
  if (working === undefined && !withMusic) throw new Error('请先安装并启用本机 Codex 工作状态 Hook')
  const music = withMusic && mediaControlPath()
  if (withMusic && !music) throw new Error('请先运行 brew install media-control')
  const node = '/opt/homebrew/opt/node@22/bin/node'
  const binary = existsSync(node) && realpathSync(node) === realpathSync(process.execPath) ? node : process.execPath
  const runner = join(folder, 'codex-publisher.mjs')
  const args = [binary, runner, hooks, ...(music ? [music] : [])].map(arg => '<string>' + arg.replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;') + '</string>').join('')
  const version = await publish(key, working ?? false)
  if (music && version !== '2') throw new Error('请先部署支持音乐状态的 API')
  stop()
  mkdirSync(agents, { recursive: true })
  write(runner, readFileSync(new URL('./codex-publisher.mjs', import.meta.url)))
  write(join(folder, 'codexPresence.ts'), readFileSync(new URL('../server/src/codexPresence.ts', import.meta.url)))
  if (music) write(join(folder, 'neteaseMusic.ts'), readFileSync(new URL('../server/src/neteaseMusic.ts', import.meta.url)))
  write(plist, `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key><array>${args}</array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
</dict></plist>
`)
  if (!launch('bootstrap', job, plist)) {
    unlinkSync(plist)
    throw new Error('未能注册登录任务')
  }
  console.log(music ? '已启用工作状态和网易云音乐同步。' : '已启用工作状态同步。')
}

const command = process.argv[2] ?? 'status'
if (process.platform !== 'darwin' && command !== 'prepare') throw new Error('同步任务需要 macOS')
switch (command) {
  case 'prepare': prepare(); break
  case 'enable': await enable(process.argv.includes('--music')); break
  case 'disable':
    stop()
    if (existsSync(keyPath)) await publish(privateKey(), false).catch(() => {})
    console.log('已停止同步。最后一次在线状态最多保留 90 秒。')
    break
  case 'status':
    console.log(!loaded() ? '登录任务未加载' : existsSync(plist) && readFileSync(plist, 'utf8').includes('/bin/media-control')
      ? '登录任务已加载，正在同步工作状态和网易云音乐' : '登录任务已加载，仅同步工作状态')
    break
  default: throw new Error('Usage: npm run codex:sync -- prepare|enable [--music]|disable|status')
}
