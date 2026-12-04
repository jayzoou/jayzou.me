import type { Knowledge, Source, SourceReference } from '../../shared/ai/contracts.js'
import { resolveSources } from './knowledge.js'

const ordinals = ['一', '二', '三', '四', '五']

export function followUpSource(knowledge: Knowledge, question: string, references: SourceReference[]): { source?: Source; notice?: string } {
  const ordinal = question.match(/第\s*([一二三四五1-5])\s*(?:篇|条|个结果)/)?.[1]
  const pointsToArticle = /(?:这篇|那篇|上面那篇|刚才那篇|刚推荐的文章)(?!文章(?:列表|推荐))/.test(question)
  if (!ordinal && !pointsToArticle) return {}
  const sources = resolveSources(knowledge, references)
  const index = ordinal ? (/\d/.test(ordinal) ? Number(ordinal) - 1 : ordinals.indexOf(ordinal)) : 0
  if (!ordinal && sources.length > 1) return { notice: '你指的是刚才推荐的哪一篇？可以告诉我标题，或说“第一篇”、“第二篇”。' }
  const source = sources[index]
  return source ? { source } : { notice: '我找不到你指的那篇文章。可以告诉我文章标题，或先让我推荐相关文章。' }
}

export function isSiteProjectQuestion(question: string) {
  return !/简历|经历|工作|负责|任职|参与/.test(question)
    && /有(?:哪些|什么|啥)项目|做了(?:哪些|什么)项目|(?:看看|查看|介绍一下)(?:你(?:的)?)?(?:网站的|站点的)?(?:项目|作品)|(?:站点|网站)项目/.test(question)
}
