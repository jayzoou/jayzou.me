// Local stdio only. Tool arguments never select files, network targets or a user identity.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { publicArticles } from '../build/api/server/src/articleSearch.js'
import { KnowledgeStore, loadKnowledgeIndex, resolveSources } from '../build/api/server/src/knowledge.js'
import { sourceReference, sourceReferenceSchema } from '../build/api/shared/ai/contracts.js'
import { activities, verifications } from '../build/api/shared/ai/activities.js'
import { sourceLimit } from '../build/api/shared/ai/ranking.js'
import { knowledgeVersion } from './lib/knowledge.mjs'
import { siteMetadata } from '../src/content/catalog.ts'

const directory = new URL('../build/api/server/data/', import.meta.url)
const manifest = new URL('knowledge.json', directory)
const snapshot = await new KnowledgeStore(await loadKnowledgeIndex(manifest, true), directory).snapshot()
if (knowledgeVersion(snapshot.articles) !== snapshot.version) throw new Error('SNAPSHOT_MISMATCH: npm run build')
const enhanced = process.env.AI_SECTION_SEARCH !== 'false'
const server = new McpServer({ name: 'aju-public-articles', version: '1.0.0' })
const reference = z.strictObject({
  path: sourceReferenceSchema.shape.path.max(180),
  anchor: sourceReferenceSchema.shape.anchor.max(128),
  version: z.string().regex(/^[a-f0-9]{20}$/),
  chunkId: z.string().regex(/^[a-f0-9]{24}$/),
})
const article = z.strictObject({
  reference, title: z.string(), heading: z.string(), url: z.url(), excerpt: z.string().max(1200),
})
const experiment = z.strictObject({ id: z.string(), title: z.string(), instruction: z.string(), url: z.url() })
const link = (path, anchor) => siteMetadata.url + path + (anchor ? '#' + anchor : '')
function describe(source) {
  const { title, heading = '', path, anchor, excerpt } = source
  return { reference: sourceReference(source), title, heading, url: link(path, anchor), excerpt }
}
function failure(code) {
  return { isError: true, content: [{ type: 'text', text: code }] }
}
function register(name, description, inputSchema, outputSchema, run) {
  server.registerTool(name, {
    description, inputSchema, outputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async (input, { signal }) => {
    if (signal.aborted) return failure('CANCELLED')
    let current
    try { current = await loadKnowledgeIndex(manifest, true) }
    catch { return failure('SNAPSHOT_UNAVAILABLE') }
    if (signal.aborted) return failure('CANCELLED')
    if (current.version !== snapshot.version) return failure('RESTART_REQUIRED')
    if (input.version && input.version !== snapshot.version) return failure('STALE_VERSION')
    const source = input.version && resolveSources(snapshot, [input], true)[0]
    if (input.version && !source) return failure('REFERENCE_NOT_FOUND')
    const result = outputSchema.parse(run(input, source))
    return { structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] }
  })
}

register('search_articles', '用问题查本站公开文章。把选中结果的 reference 原样传给另两个工具。',
  z.strictObject({ query: z.string().trim().min(1).max(200) }),
  z.strictObject({ articles: z.array(article).max(sourceLimit) }),
  ({ query }) => ({ articles: publicArticles(snapshot, query, enhanced).filter(row => row.chunkId).map(describe) }))

register('read_article_section', '核对来源后返回命中原句和所在公开章节的全文。',
  reference, article.extend({ text: z.string().max(30000) }), (ref, source) => {
    const page = snapshot.articles.find(row => row.path === ref.path)
    return { ...describe(source), text: page.sections.find(section => section.anchor === ref.anchor).text }
  })

register('list_experiments', '列出该来源已登记的实验入口。没有匹配实验时返回空列表。',
  reference, z.strictObject({ reference, experiments: z.array(experiment) }), (ref, source) => {
    const experiments = Object.values(verifications).filter(item => item.path === ref.path &&
      (item.anchor === ref.anchor || item.related === ref.anchor || source.activity?.anchor === item.anchor))
      .map(item => ({ id: item.id, title: item.title, instruction: item.instruction,
        url: link(item.path, item.labAnchor ?? item.anchor) }))
    const activity = activities.find(item => item.path === ref.path && item.id === source.activity?.id)
    if (!experiments.length && activity) experiments.push({ id: activity.id, title: source.heading,
      instruction: activity.capability, url: link(activity.path, activity.anchor) })
    return { reference: ref, experiments }
  })

await server.connect(new StdioServerTransport())
