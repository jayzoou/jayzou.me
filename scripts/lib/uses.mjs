import { toString } from 'mdast-util-to-string'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { z } from 'zod'

const markdown = unified().use(remarkParse).use(remarkGfm)
const text = node => toString(node).trim()
const sections = new Map([['AI', 'ai'], ['开发环境', 'dev'], ['开源项目', 'oss'], ['日常使用', 'day']])
const otherSections = new Set(['使用状态', '关于这份清单'])
const statuses = new Map([['🟢 常用', '常用'], ['🔵 按需', '按需'], ['🟡 体验', '体验']])
const required = z.string().trim().min(1)
const https = z.url({ protocol: /^https$/ }).refine(value => {
  const url = new URL(value)
  return !url.username && !url.password
}, '链接不能带登录信息')

function toolId(name) {
  return name.toLowerCase().replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '')
}

function addLink(tool, url, label) {
  const href = https.parse(url)
  if (tool.links.some(link => link.href === href)) return
  const host = new URL(href).hostname
  const fallback = host === 'github.com' ? 'GitHub' : /^(docs|pip)\./.test(host) ? '文档' : '官网'
  tool.links.push({ label: label || fallback, href })
}

function parseList(source) {
  const groups = []
  const tools = new Map()
  let group, project, subsection
  function add(name, status = null) {
    const id = toolId(name)
    const tool = tools.get(id) ?? { id, name, summary: '', status, notes: [], links: [] }
    if (!id || tool.name !== name || group.ids.includes(id)) throw Error('工具名称重复或冲突：' + name)
    if (status && tool.status && tool.status !== status) throw Error('使用状态冲突：' + name)
    tool.status ??= status
    group.ids.push(id)
    tools.set(id, tool)
    return tool
  }

  // Only tool tables and third-level project entries are part of the inventory.
  for (const node of markdown.parse(source).children) {
    if (node.type === 'heading' && node.depth === 2) {
      const name = text(node)
      const id = sections.get(name)
      if (!id && !otherSections.has(name)) throw Error('未知清单章节：' + name)
      if (groups.some(item => item.id === id)) throw Error('分类重复：' + name)
      group = id ? { id, name, ids: [] } : null
      if (group) groups.push(group)
      project = subsection = null
      continue
    }
    if (!group) continue
    if (node.type === 'heading' && node.depth === 3) {
      subsection = text(node)
      if (group.id === 'oss') {
        const link = node.children.find(item => item.type === 'link')
        if (!link) throw Error('开源项目缺少仓库链接：' + subsection)
        project = add(subsection)
        addLink(project, link.url, 'GitHub')
      }
      continue
    }
    if (node.type === 'paragraph' && /^\s*\|?\s*工具\s*\|/m.test(text(node))) {
      throw Error('无法识别工具表格：' + group.name)
    }
    if (node.type === 'paragraph' && project) {
      const links = node.children.filter(item => item.type === 'link')
      if (links.length) {
        for (const link of links) addLink(project, link.url, text(link))
      } else if (!project.summary) {
        project.summary = text(node)
      } else {
        project.notes.push(text(node))
      }
    }
    if (node.type !== 'table') continue
    const [header, ...rows] = node.children
    const columns = header.children.map(text).join('|')
    if (subsection === '当前编辑器配置' && columns === '项目|配置') continue
    if (!['工具|用途|状态', '工具|用途'].includes(columns) || !rows.length || group.id === 'oss') {
      throw Error('不支持的工具表格：' + columns)
    }
    for (const row of rows) {
      const [title, summary, frequency] = row.children
      if (row.children.length !== header.children.length) throw Error('工具表格列数异常：' + text(row))
      const status = frequency ? statuses.get(text(frequency)) : null
      if (frequency && !status) throw Error('未知使用状态：' + text(row))
      const tool = add(text(title), status)
      if (tool.summary && tool.summary !== text(summary)) tool.notes.unshift(tool.summary)
      tool.summary = required.parse(text(summary))
      const link = title.children.find(item => item.type === 'link')
      if (link) addLink(tool, link.url)
    }
  }
  if (groups.length !== sections.size || groups.some(item => !item.ids.length)) throw Error('工具分类缺失或为空')
  for (const tool of tools.values()) if (!tool.summary) throw Error('工具缺少用途：' + tool.name)
  return { groups, tools: [...tools.values()] }
}

const settingsSchema = z.object({
  'workbench.colorTheme': required,
  'workbench.iconTheme': required,
  'editor.fontFamily': required,
  'editor.fontSize': z.number().positive(),
  'editor.fontLigatures': z.boolean(),
})

export async function buildUses(read) {
  const [source, rules, config, plugins] = await Promise.all([
    read('uses/README.md'), read('ai/codex/AGENTS.md'),
    read('configs/vscode/settings.json'), read('configs/vscode/extensions.json'),
  ])
  const list = parseList(source)
  const agents = markdown.parse(rules)
  const quote = agents.children.find(node => node.type === 'blockquote')
  if (!quote || !text(quote)) throw Error('AGENTS.md 缺少工作原则')
  // Project only the public display fields, never embed an entire settings file.
  const settings = settingsSchema.parse(JSON.parse(config))
  const extensions = z.object({ recommendations: z.array(required) })
    .parse(JSON.parse(plugins))
  return {
    ...list,
    principle: text(quote),
    editor: {
      theme: settings['workbench.colorTheme'],
      icons: settings['workbench.iconTheme'],
      font: settings['editor.fontFamily'].split(',')[0].trim(),
      size: settings['editor.fontSize'],
      ligatures: settings['editor.fontLigatures'],
      extensions: new Set(extensions.recommendations).size,
    },
  }
}
