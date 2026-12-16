import type { SiteInput } from '../../shared/ai/siteTool.js'
import { exploreSite } from '../../shared/explore/site.js'
import { randomUUID } from 'node:crypto'
import type { UIMessageChunk } from 'ai'
import { contractVersion, type Knowledge, type Source } from '../../shared/ai/contracts.js'
import { articleSource } from './knowledge.js'

function start(): UIMessageChunk {
  return { type: 'start', messageId: randomUUID(), messageMetadata: { contractVersion } }
}

export type FallbackReason = 'offline' | 'quota' | 'timeout' | 'provider'
const explanation = {
  offline: 'AI 暂停生成', quota: '本次请求超出可用额度', timeout: '模型回复超时', provider: '模型服务暂时不可用',
}

export async function* localChat(reason: FallbackReason, articles: Source[], notice?: string, site?: SiteInput): AsyncGenerator<UIMessageChunk> {
  yield start()
  const id = randomUUID()
  const detail = notice || (site ? '可以从下面的入口继续探索。' : articles.length ? '以下是站内检索结果，可展开摘录或打开原文。'
    : '没有找到匹配的章节，可以换个关键词或直接[浏览文章](/posts/)。')
  yield { type: 'text-start', id }
  yield { type: 'text-delta', id, delta: explanation[reason] + '，已切换到站内资料。' + detail }
  yield { type: 'text-end', id }
  if (site) {
    const toolCallId = randomUUID()
    yield { type: 'tool-input-available', toolName: 'exploreSite', toolCallId, input: site }
    yield { type: 'tool-output-available', toolCallId, output: exploreSite(site) }
  } else if (articles.length) {
    const toolCallId = randomUUID()
    yield { type: 'tool-input-available', toolName: 'recommendArticles', toolCallId, input: { query: '' } }
    yield { type: 'tool-output-available', toolCallId, output: { articles } }
  }
  yield { type: 'finish', finishReason: 'stop' }
}

export async function* localReading(article: Knowledge['articles'][number]): AsyncGenerator<UIMessageChunk> {
  yield start()
  yield { type: 'data-reading', data: article.sections.length ? article.sections.slice(0, 5).map(section => articleSource(article, section)) : [articleSource(article)] }
  yield { type: 'finish', finishReason: 'stop' }
}

export async function* localHint(hint: string): AsyncGenerator<UIMessageChunk> {
  yield start()
  yield { type: 'data-eventLoopHelp', data: { text: 'AI 暂停生成。作者提示：' + hint } }
  yield { type: 'finish', finishReason: 'stop' }
}
