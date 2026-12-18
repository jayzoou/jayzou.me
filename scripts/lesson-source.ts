import { readFile } from 'node:fs/promises'
import { codeToTokens } from 'shiki'
import type { Plugin } from 'vite'
import { buildGuide } from './agent-source.ts'

// Source excerpts are inert build inputs. No highlighter is shipped to the reader.
export function lessonSource(): Plugin {
  return {
    name: 'lesson-source',
    enforce: 'pre',
    resolveId(id) { if (id === 'virtual:agent-source') return '\0virtual:agent-source' },
    async load(id) {
      if (id === '\0virtual:agent-source') {
        const guide = await buildGuide(file => this.addWatchFile(file))
        return 'export default ' + JSON.stringify(guide)
      }
      if (!id.endsWith('.txt?lesson')) return
      const file = id.slice(0, -'?lesson'.length)
      this.addWatchFile(file)
      const source = (await readFile(file, 'utf8')).trimEnd()
      const lang = file.endsWith('.tsx.txt') ? 'tsx' : file.endsWith('.ts.txt') ? 'ts' : 'js'
      const tokens = async (text: string, language: 'tsx' | 'ts' | 'js' | 'sql') =>
        (await codeToTokens(text, { lang: language, theme: 'github-dark' })).tokens
      const rows = await tokens(source, lang)
      // Highlight embedded SELECT statements without changing the original lines.
      for (const match of source.matchAll(/^ +SELECT [^\n]+[\s\S]*?^ +LIMIT \$\d+$/gm)) {
        const start = source.slice(0, match.index).split('\n').length - 1
        const sql = await tokens(match[0], 'sql')
        rows.splice(start, sql.length, ...sql)
      }
      if (rows.map(row => row.map(t => t.content).join('')).join('\n') !== source) {
        throw new Error('Source text mismatch in ' + file)
      }
      return 'export default ' + JSON.stringify(rows.map(row => row.map(t => [t.content, t.color])))
    },
  }
}
