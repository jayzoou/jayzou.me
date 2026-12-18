import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { codeToTokens } from 'shiki'
import { sourcePaths, topics, type Mode, type Point, type Snippet } from '../src/component/posts/react-for-vue/guide.ts'

export function locateLine(lines: string[], anchor: string, path: string) {
  const indices = lines.flatMap((text, i) => text.includes(anchor) ? [i] : [])
  const exact = indices.filter(i => lines[i].trim() === anchor)
  const matches = exact.length ? exact : indices
  if (matches.length !== 1) throw new Error(path + ' expected one line for ' + JSON.stringify(anchor) + ', found ' + matches.length)
  return matches[0]
}

export async function buildGuide(watch: (file: string) => void) {
  const files = await Promise.all(Object.values(sourcePaths).map(async path => {
    const file = resolve(path)
    watch(file)
    const source = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n').trimEnd()
    const revision = createHash('sha256').update(source).digest('hex').slice(0, 8)
    const { tokens } = await codeToTokens(source, { lang: path.endsWith('.tsx') ? 'tsx' : 'ts', theme: 'github-dark' })
    const rows: Snippet['rows'] = tokens.map(row => row.map(token => [token.content, token.color ?? '#e1e4e8']))
    const lines = rows.map(row => row.map(([text]) => text).join(''))
    if (lines.join('\n') !== source) throw new Error('Source text mismatch in ' + path)
    return { path, revision, rows, lines }
  }))

  const read = (mode: Mode) => ([label, anchor, note, file = mode]: Point): Snippet => {
    const { path, lines, revision, rows } = files.find(item => item.path === sourcePaths[file])!
    const index = locateLine(lines, anchor, path)
    const start = Math.max(index - 4, 0)
    return { label, note, path, revision, line: index + 1, start: start + 1, rows: rows.slice(start, index + 5) }
  }

  return Object.fromEntries(Object.entries(topics).map(([id, topic]) => [id, {
    ...topic, practice: topic.practice.map(read('practice')), home: topic.home.map(read('home')),
  }]))
}
