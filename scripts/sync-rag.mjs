// Copy teaching sources only, from an immutable git revision. Review the diff before publishing.
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'

const repo = process.argv[2]
if (!repo) throw new Error('Usage: node scripts/sync-rag.mjs /path/to/kb-qa')
const commit = 'd5aeaf5f83cb5ad3db86a345d7196e48fc8385c0'
const sources = [
  'app/chat/page.tsx',
  'app/api/chat/route.ts',
  'lib/rag/retrieve.mjs',
  'lib/rag/embedding.mjs',
  'db/schema.mjs',
  'app/upload/page.tsx',
  'app/api/upload/route.ts',
  'lib/ingest/pipeline.mjs',
  'scripts/read-document.mjs',
  'scripts/chunk-document.mjs',
  'scripts/eval-rag.mjs',
]
for (const file of sources) {
  const code = execFileSync('git', ['-C', repo, 'show', commit + ':' + file], { encoding: 'utf8' })
  if (/-----BEGIN .*PRIVATE KEY|sk-[a-zA-Z0-9_-]{16,}|\/Users\//.test(code)) throw new Error('Review ' + file)
  const target = new URL('../pages/posts/ai/rag/' + file + '.txt', import.meta.url)
  await mkdir(new URL('.', target), { recursive: true })
  await writeFile(target, code.replace(/[ \t]+$/gm, '').trimEnd() + '\n')
}
