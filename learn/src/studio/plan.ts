import { compose, isNodeBlock } from './material'

export type Example = {
  index: number
  language: string
  path: string
  code: string
  start: number
  end: number
  section: number
}
export type Section = { title: string; start: number; end: number; index: number }
export const environments = {
  node: 'Node.js · 终端项目',
  next: 'Next.js · 多文件项目',
  local: '本机项目',
  web: '网页预览',
  read: '阅读与复盘',
}
export type Environment = keyof typeof environments
const clean = (s: string) =>
  s
    .replace(/[*`]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim()
function fileName(meta: string, code: string, heading: string) {
  const named = meta.match(/\b(?:file(?:name)?|path)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s]+))/i)
  if (named) return named[1] || named[2] || named[3]
  const path = /([\w@./()[\]-]+\.(?:[cm]?[jt]sx?|html?|css|py|json|sql|vue|sh))\b/i
  const comment = code.match(/^\s*(?:\/\/|#|<!--|\/\*)\s*(?:文件[：:]\s*)?([^\n]+)/)
  return comment?.[1].match(path)?.[1] ?? heading.match(path)?.[1] ?? ''
}
export function webExample(b: Example) {
  return (
    !!compose([b]) && !(/^(js|javascript)$/.test(b.language) && /^\s*(?:import\s|export\s|require\s*\()/m.test(b.code))
  )
}
export function parsePlan(text: string) {
  const lines = text.split(/\r?\n/)
  const blocks: Example[] = []
  const headings: { title: string; start: number; depth: number }[] = []
  const checks: string[] = []
  const acceptance: string[] = []
  let inChecklist = false
  let heading = '',
    title = ''
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})\s*([\w+-]*)(.*)$/)
    if (fence) {
      const start = i
      const closing = new RegExp('^\\s*' + fence[1][0] + '{' + fence[1].length + ',}\\s*$')
      while (++i < lines.length && !closing.test(lines[i])) {
        /* skip Markdown inside the example */
      }
      const code = lines.slice(start + 1, i).join('\n')
      const language = fence[2].toLowerCase()
      const path = fileName(fence[3], code, heading)
      blocks.push({ index: blocks.length, language, path, code, start, end: Math.min(i + 1, lines.length), section: 0 })
      continue
    }
    const h = line.match(/^\s{0,3}(#{1,6})\s+(.+)/)
    if (h) {
      heading = clean(h[2])
      if (h[1] === '#' && !title) title = heading
      else headings.push({ title: heading, start: i, depth: h[1].length })
    }
    if (h) inChecklist = /验收|自检清单/.test(heading)
    if (/^\s*\*{0,2}(?:今日|最终)?验收清单/.test(line)) inChecklist = true
    const task = line.match(/^\s*[-*+]\s+\[[ xX]\]\s*(.+)/)
    if (task) {
      checks.push(clean(task[1]))
      if (inChecklist) acceptance.push(clean(task[1]))
    }
  }
  if (!blocks.length && /^\s*(?:<!doctype|<[a-z][\w-]*[\s/>])/i.test(text))
    blocks.push({ language: 'html', code: text, index: 0, path: '', start: 0, end: lines.length, section: 0 })
  const main = headings.filter(
    (h) => h.depth <= 2 || /^(?:任务\s*[A-Z0-9一二三四五六七八九]|实战|练习\s*\d)/i.test(h.title),
  )
  const parts = main.length ? main : headings
  const starts = parts[0]?.start === 0 ? parts : [{ title: title || '开篇', start: 0 }, ...parts]
  const sections: Section[] = starts.map((s, i) => ({ ...s, index: i, end: starts[i + 1]?.start ?? lines.length }))
  let cursor = 0
  for (const b of blocks) {
    while (sections[cursor + 1]?.start <= b.start) cursor++
    b.section = cursor
  }
  const pages = blocks.filter((b) => /\/(?:layout|page)\.[jt]sx?$/.test(b.path))
  const routes = blocks.filter((b) => /\/api\/.+\/route\.[jt]s$/.test(b.path))
  const linked = !!(pages.length && routes.length)
  const node = blocks.find((b) => /node:readline|process\.stdin/.test(b.code)) ?? blocks.find(isNodeBlock)
  const cli = blocks.find(
    (b) => /^(js|mjs|javascript)$/.test(b.language) && /\.mjs$/i.test(b.path) && !b.path.startsWith('public/'),
  )
  const entry = node ?? cli ?? blocks.find((b) => b.language === 'js' && /node\s+[\w./-]+\.[mc]?js\b/.test(text))
  const web = blocks.filter(webExample)
  const needsServer =
    web.length > 0 &&
    (/node\s+(?:--[\w=-]+\S*\s+)*server\.mjs\b|public\/(?:index\.html|[\w-]+\.mjs)/i.test(text) ||
      web.some((b) => /fetch\s*\(\s*['"]\/api|<script[^>]+src=/.test(b.code)))
  const next =
    linked || blocks.some((b) => /^(?:src\/)?app\/|^next\.config/.test(b.path) || /from ['"]next\//.test(b.code))
  const code = blocks.filter((b) =>
    /^(?:[cm]?[jt]sx?|python|py|vue|node|sql|html?|css|javascript|typescript|nodejs)$/.test(b.language),
  )
  const env: Environment = next
    ? 'next'
    : needsServer
      ? 'local'
      : web.some((b) => b.language.startsWith('htm'))
        ? 'web'
        : entry
          ? 'node'
          : code.some((b) => /tsx?|jsx|python|sql/.test(b.language) || (!!b.path && !webExample(b)))
            ? 'local'
            : web.length
              ? 'web'
              : blocks.some((b) => /^(bash|sh|powershell)$/.test(b.language))
                ? 'local'
                : 'read'
  const firstTask = sections.find((s) => /^(第\s*1\s*步|任务\s*A|.*上午)/.test(s.title)) ?? sections[1] ?? sections[0]
  const primary = linked
    ? [...pages, ...routes, ...blocks.filter((b) => /^(?:src\/)?(?:lib|components)\//.test(b.path))]
    : env === 'node' && entry
      ? [entry]
      : needsServer
        ? code.filter((b) => b.path || b.language === 'html')
        : env === 'web'
          ? web
          : next
            ? [...pages, ...routes, ...code.filter((b) => b.path)]
            : code.length
              ? [code.find((b) => b.path) ?? code[0]]
              : []
  const recommended = Array.from(new Set(primary.map((b) => b.section))).sort((a, b) => a - b)
  if (!recommended.length)
    recommended.push(
      env === 'local' && blocks.length
        ? (blocks.find((b) => /bash|sh/.test(b.language))?.section ?? firstTask.index)
        : firstTask.index,
    )
  const envKeys = Array.from(
    new Set(blocks.flatMap((b) => Array.from(b.code.matchAll(/process\.env\.([A-Z][A-Z_0-9]+)/g), (m) => m[1]))),
  )
  const deps = Array.from(
    new Set(
      blocks.flatMap((b) =>
        Array.from(
          b.code.matchAll(/(?:\bfrom\s*|\bimport\s*|\brequire\(\s*)['"]([@\w-][\w@./-]*)['"]/g),
          (m) => m[1],
        ).filter((s) => !s.startsWith('@/')),
      ),
    ),
  )
  const verify = acceptance.length
    ? acceptance
    : checks.filter((c) => !/^注册|^创建 API|^把 Key|^充值|^新建练习/.test(c))
  const label = linked ? '页面与接口联调' : env === 'node' && entry?.path ? entry.path : sections[recommended[0]].title
  const goal = [
    linked ? label + ' · ' + pages.map((p) => p.path).join('、') + ' → ' + routes.map((r) => r.path).join('、') : label,
    ...(verify.length
      ? verify.slice(-6).map((c) => '• ' + c)
      : sections
          .filter((s) => /验收|自测|验证/.test(s.title))
          .slice(0, 3)
          .map((s) => s.title)),
  ]
    .join('\n')
    .slice(0, 3800)
  return { title, lines, sections, blocks, env, recommended, goal, checks, label, envKeys, deps, linked, needsServer }
}
export type Plan = ReturnType<typeof parsePlan>

// Never pass deselected code through the prose. File names are labels, not filesystem paths.
export function excerpt(plan: Plan, ids: number[], files: Example[], changes: Record<number, string>) {
  const included = new Set(files.map((b) => b.index))
  const starts = new Map(plan.blocks.map((b) => [b.start, b]))
  return plan.sections
    .filter((s) => ids.includes(s.index))
    .map((s) => {
      const content: string[] = []
      for (let i = s.start; i < s.end; i++) {
        const b = starts.get(i)
        if (!b) {
          content.push(plan.lines[i])
          continue
        }
        if (included.has(b.index)) {
          const code = changes[b.index] ?? b.code
          if (b.path) content.push('文件 · ' + b.path)
          content.push('```' + b.language, code, '```')
        }
        i = b.end - 1
      }
      return content.join('\n')
    })
    .join('\n\n')
}
