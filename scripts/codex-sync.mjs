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

async function enable() {
  const withMusic = process.argv.includes('--music')
  const withWriting = process.argv.includes('--writing')
  const withTesting = process.argv.includes('--testing')
  const withRest = process.argv.includes('--rest')
  const key = privateKey()
  if (publicKey(key) !== publisherPublicKey) throw new Error('请先部署这台 Mac 对应的验签公钥')
  const working = await codexWorking(hooks)
  if (working === undefined && !withMusic && !withWriting && !withTesting && !withRest) throw new Error('请先安装并启用本机 Codex 工作状态 Hook')
  const music = withMusic && mediaControlPath()
  if (withMusic && !music) throw new Error('请先运行 brew install media-control')
  let writing
  if (withWriting) {
    const { categories, getArticle } = await import('../src/content/catalog.ts')
    const posts = resolve('pages/posts')
    if (!existsSync(posts)) throw new Error('找不到博客正文目录')
    const indexes = categories.map(c => c.path).filter(path => getArticle(path)?.status === 'published')
    writing = JSON.stringify({ posts, indexes })
  }
  const node = '/opt/homebrew/opt/node@22/bin/node'
  const binary = existsSync(node) && realpathSync(node) === realpathSync(process.execPath) ? node : process.execPath
  const runner = join(folder, 'codex-publisher.mjs')
  const args = [binary, runner, hooks, ...(music ? [music] : []), ...(writing ? ['--writing'] : []),
    ...(withTesting ? ['--testing'] : []), ...(withRest ? ['--rest'] : [])].map(arg => '<string>' + arg.replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;') + '</string>').join('')
  const headers = await publish(key, working ?? false)
  if (music && headers.get('X-Presence-Version') !== '2') throw new Error('请先部署支持音乐状态的 API')
  if (writing && headers.get('X-Presence-Writing') !== '1') throw new Error('请先部署支持写作状态的 API')
  if (withTesting && headers.get('X-Presence-Testing') !== '1') throw new Error('请先部署支持测试状态的 API')
  if (withRest && headers.get('X-Presence-Rest') !== '1') throw new Error('请先部署支持阿橘休息动作的 API')
  stop()
  mkdirSync(agents, { recursive: true })
  write(runner, readFileSync(new URL('./codex-publisher.mjs', import.meta.url)))
  write(join(folder, 'codexPresence.ts'), readFileSync(new URL('../server/src/codexPresence.ts', import.meta.url)))
  if (music) write(join(folder, 'neteaseMusic.ts'), readFileSync(new URL('../server/src/neteaseMusic.ts', import.meta.url)))
  if (withRest) write(join(folder, 'catRest.ts'), readFileSync(new URL('../server/src/catRest.ts', import.meta.url)))
  if (withTesting) {
    write(join(folder, 'deskTasks.ts'), readFileSync(new URL('../server/src/deskTasks.ts', import.meta.url)))
    write(join(folder, 'tests.txt'), resolve('build/.desk-tests'))
  }
  if (writing) {
    write(join(folder, 'blogWriting.ts'), readFileSync(new URL('../server/src/blogWriting.ts', import.meta.url)))
    write(join(folder, 'writing.json'), writing)
  }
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
  console.log('已启用' + modes(args) + '同步。')
}

function modes(args) {
  return ['工作状态', ...(args.includes('/bin/media-control') ? ['网易云音乐'] : []),
    ...(args.includes('--writing') ? ['博客写作'] : []), ...(args.includes('--testing') ? ['测试'] : []),
    ...(args.includes('--rest') ? ['阿橘休息动作'] : [])].join('、')
}

const command = process.argv[2] ?? 'status'
if (process.platform !== 'darwin' && command !== 'prepare') throw new Error('同步任务需要 macOS')
switch (command) {
  case 'prepare': prepare(); break
  case 'enable': await enable(); break
  case 'disable':
    stop()
    if (existsSync(keyPath)) await publish(privateKey(), false).catch(() => {})
    console.log('已停止同步。最后一次在线状态最多保留 90 秒。')
    break
  case 'status':
    console.log(!loaded() || !existsSync(plist) ? '登录任务未加载' : '登录任务已加载，正在同步' + modes(readFileSync(plist, 'utf8')))
    break
  default: throw new Error('Usage: npm run codex:sync -- prepare|enable [--music] [--writing] [--testing] [--rest]|disable|status')
}
