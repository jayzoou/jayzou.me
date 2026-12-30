import { lookup, withArticleClient } from './lib/aju-client.mjs'

const query = process.argv.slice(2).join(' ').trim()
if (!query || query.length > 200) {
  console.error('用法：node scripts/aju-lookup.mjs "打开 RAG 教程的检查引用"（1–200 字符）')
  process.exitCode = 1
} else {
  const results = await withArticleClient(client => lookup(client, query))
  console.log(JSON.stringify(results, null, 2))
}
