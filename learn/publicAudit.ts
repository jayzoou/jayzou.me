import { createHash } from 'node:crypto'
import { lstat, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { paths } from './src/course'
import bank from './src/practice/bank.json' with { type: 'json' }

const pages = new Set(paths.map(path => join('.', path, 'index.html')))
const fields = new Set('topic id title area day source contentId unit rubric reference detail version hint'.split(' '))
const rules: [string, RegExp][] = [
  ['个人模式或接口', /learn-mode|\/api\/(?:learning|plans|practice|questions|subjects|operations|capabilities|interviews|projects)\b|codex:\/\//i],
  ['本机资料', /\/(?:Users|home)\/[^/\s]+\/|[A-Z]:\\+Users\\+|workbench\.sqlite|study\.json|面试题积累与复习计划|https?:\/\/(?:localhost|127\.0\.0\.1):\d+/i],
  ['完整记录编号', /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/i],
  ['凭据', /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sk-|gh[pousr]_|github_pat_|AKIA|Bearer )[a-zA-Z0-9_-]{16,}/],
  ['联系方式', /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<![\d.])1[3-9]\d{9}(?!\d)/i],
]

export function inspect(name: string, content: string) {
  for (const [reason, pattern] of rules) {
    if (pattern.test(content)) throw Error(name + ' 需复核 ' + reason)
  }
  if (pages.has(name)) {
    for (const marker of ['name="learn-edition" content="public"', 'noindex,nofollow', "connect-src 'none'",
      'name="referrer" content="no-referrer"', '公开版保存说明']) {
      if (!content.includes(marker)) throw Error(name + ' 缺少公开版保护 ' + marker)
    }
  }
}

export async function audit(root: string, manifest: string) {
  if (bank.some(q => !q.source.startsWith('https://') || Object.keys(q).some(k => !fields.has(k))))
    throw Error('请核对公开题库字段与来源')
  const expected: Record<string, string> = JSON.parse(await readFile(manifest, 'utf8'))
  const pending = new Set([...pages, ...Object.keys(expected)])
  const dirs = new Set(['assets', ...Array.from(pages).flatMap(name => {
    const parts = name.split('/')
    return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('/'))
  })])
  if (!(await lstat(root)).isDirectory()) throw Error('公开目录无效')
  async function walk(dir: string) {
    for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
      const name = join(dir, entry.name)
      if (entry.isDirectory() && dirs.has(name)) {
        await walk(name)
        continue
      }
      if (!entry.isFile() || !pending.delete(name) ||
        !(pages.has(name) || /^assets\/[\w.-]+\.(js|css)$/.test(name))) throw Error('公开目录含未授权文件或链接')
      const data = await readFile(join(root, name))
      if (createHash('sha256').update(data).digest('hex') !== expected[name]) throw Error(name + ' 与构建清单不符')
      inspect(name, data.toString('utf8'))
    }
  }
  await walk('')
  if (pending.size) throw Error('公开产物缺失')
  return { pages: pages.size, files: Object.keys(expected).length, questions: bank.length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('公开产物核对通过', await audit('../build/learn-public', '../build/learn-public-render/expected.json'))
}
