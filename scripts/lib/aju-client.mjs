import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

export async function withArticleClient(run) {
  const client = new Client({ name: 'aju-lookup', version: '1.0.0' })
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [fileURLToPath(new URL('../aju-mcp.mjs', import.meta.url))],
      env: { AI_SECTION_SEARCH: process.env.AI_SECTION_SEARCH ?? 'true' },
    }))
    const { tools } = await client.listTools()
    for (const name of ['search_articles', 'read_article_section', 'list_experiments']) {
      if (!tools.some(tool => tool.name === name && tool.annotations?.readOnlyHint)) throw new Error('Missing tool ' + name)
    }
    return await run(client, tools)
  } finally {
    await client.close()
  }
}

export async function lookup(client, query) {
  async function call(name, args) {
    const result = await client.callTool({ name, arguments: args })
    if (result.isError) throw new Error(result.content[0].text)
    return result.structuredContent
  }
  const { articles } = await call('search_articles', { query })
  const results = []
  for (const { reference } of articles) {
    const { title, heading, excerpt, url, text } = await call('read_article_section', reference)
    if (!text.includes(excerpt)) throw new Error('QUOTE_NOT_FOUND')
    const { experiments } = await call('list_experiments', reference)
    results.push({ title, heading, excerpt, url, reference, experiments })
  }
  return results
}
