import { activities } from '../../shared/ai/activities.js'
import { qualifies, threshold, weights, sourceLimit } from '../../shared/ai/ranking.js'
import type { Ranking } from '../../shared/ai/trace.js'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { knowledgeIndexSchema, knowledgeShardSchema, profileSchema } from '../../shared/ai/contracts.js'
import type { Knowledge, KnowledgeIndex, KnowledgeShard, Source, SourceReference } from '../../shared/ai/contracts.js'

export async function loadKnowledgeIndex(filename: string, required = false): Promise<KnowledgeIndex> {
  try { return knowledgeIndexSchema.parse(JSON.parse(await readFile(filename, 'utf8'))) }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      if (required) throw new Error(`Required knowledge snapshot is missing: ${filename}. Run npm run build and deploy its API artifact.`, { cause: error })
      return { version: 'unconfigured', shards: [] }
    }
    throw error
  }
}

// Startup only parses the manifest; article bodies load per shard on demand.
export class KnowledgeStore {
  private readonly index: KnowledgeIndex
  private readonly directory: URL
  private readonly shardCache = new Map<string, Promise<KnowledgeShard>>()
  private snapshotCache?: Promise<Knowledge>

  constructor(index: KnowledgeIndex, directory: string | URL) {
    this.index = index
    const href = directory instanceof URL ? directory.href : pathToFileURL(directory).href
    this.directory = new URL(href.endsWith('/') ? href : `${href}/`)
  }

  get version() { return this.index.version }
  get articleCount() { return this.index.shards.reduce((total, shard) => total + shard.articleCount, 0) }

  private loadShard(file: string): Promise<KnowledgeShard> {
    let pending = this.shardCache.get(file)
    if (!pending) {
      pending = readFile(new URL(file, this.directory), 'utf8').then(raw => knowledgeShardSchema.parse(JSON.parse(raw)))
      pending.catch(() => { this.shardCache.delete(file) })
      this.shardCache.set(file, pending)
    }
    return pending
  }

  async snapshot(): Promise<Knowledge> {
    this.snapshotCache ??= Promise.all(this.index.shards.map(shard => this.loadShard(shard.file)))
      .then(shards => ({ version: this.index.version, articles: shards.flatMap(shard => shard.articles) }))
    return this.snapshotCache
  }

  async article(path: string): Promise<Knowledge['articles'][number] | undefined> {
    const normalized = path.replace(/\/$/, '')
    const entry = this.index.shards.find(shard => shard.paths.some(item => item.replace(/\/$/, '') === normalized))
    if (!entry) return undefined
    const shard = await this.loadShard(entry.file)
    return shard.articles.find(article => article.path.replace(/\/$/, '') === normalized)
  }
}

export type KnowledgeReader = Pick<KnowledgeStore, 'version' | 'articleCount' | 'snapshot' | 'article'>

export function staticKnowledgeStore(knowledge: Knowledge): KnowledgeReader {
  return {
    version: knowledge.version,
    articleCount: knowledge.articles.length,
    snapshot: async () => knowledge,
    article: async path => knowledge.articles.find(article => article.path.replace(/\/$/, '') === path.replace(/\/$/, '')),
  }
}
export async function loadProfile(filename: string) {
  return profileSchema.parse(JSON.parse(await readFile(filename, 'utf8')))
}

export function articleSource(article: Knowledge['articles'][number], section = article.sections[0], matches: string[] = []): Source {
  const text = section?.text || article.description
  const positions = matches.map(term => text.toLowerCase().indexOf(term)).filter(index => index >= 0)
  const start = positions.length ? Math.max(0, Math.min(...positions) - 45) : 0
  const end = start + 350
  return {
    activity: article.activities?.find(item => activities.some(entry => entry.id === item.id
      && entry.path === article.path && entry.sections.some(anchor => anchor === section?.anchor))),
    path: article.path, title: article.title, description: article.description,
    anchor: section?.anchor || '', heading: section?.heading,
    excerpt: (start ? '…' : '') + text.slice(start, end).trim() + (text.length > end ? '…' : ''),
  }
}

export function resolveSources(knowledge: Knowledge, references: SourceReference[]) {
  return references.map(({ path, anchor, version }) => {
    if (version && version !== knowledge.version) return undefined
    const article = knowledge.articles.find(item => item.path === path)
    if (!article) return undefined
    const section = article.sections.find(item => item.anchor === anchor)
    return !anchor || section ? { ...articleSource(article, section), version: knowledge.version } : undefined
  })
}

export const topics = [
  ['闭包', 'closure'], ['事件循环', 'event loop', 'event_loop'], ['防抖', 'debounce'],
  ['节流', 'throttle'], ['作用域', 'scope'], ['原型链', 'prototype chain'],
  ['渲染流程', '浏览器渲染', '浏览器的底层逻辑', 'rendering pipeline'],
]
const queryPhrases = /请(?:帮我|给我)?|帮我|给我|有(?:没有|哪些|什么)|找(?:一|几)篇|推荐|一些|讲讲|解释|介绍|关于|相关(?:的)?|站内|(?:一|几)篇|的(?:文章|博客|笔记)|文章|博客|笔记|是什么|什么意思|怎么|如何|一下|什么|第[一二三四五12345]+(?:篇|条|个)|这篇|刚才|讲了/gu

function matchingTerms(query: string) {
  let normalized = query.normalize('NFKC').toLowerCase().replace(queryPhrases, ' ')
  const groups = topics.filter(group => group.some(term => normalized.includes(term)))
  for (const group of groups) {
    for (const term of group) normalized = normalized.replaceAll(term, ' ')
  }
  const remaining = normalized.match(/[a-z][a-z0-9_+.-]*|[\p{Script=Han}]{2,}/gu) || []
  // A recognized topic anchors the query. Extra words still influence ranking when present.
  return { required: groups.length ? groups : remaining.map(term => [term]), terms: [...groups, ...remaining.map(term => [term])] }
}

export function searchArticles(knowledge: Knowledge, query: string, observe?: (ranking: Ranking) => void): Source[] {
  const { required, terms } = matchingTerms(query)
  const scanned = required.length ? knowledge.articles.length : 0
  const score = (value: string) => {
    const lower = value.toLowerCase()
    return terms.reduce((total, group) => total + Number(group.some(term => lower.includes(term))), 0)
  }
  const ranked = (scanned ? knowledge.articles : []).flatMap(article => {
    const corpus = [article.title, article.description, ...article.sections.flatMap(section => [section.heading, section.text])].join(' ').toLowerCase()
    if (!required.every(group => group.some(term => corpus.includes(term)))) return []
    const sections = article.sections.map((section, i) => {
      const heading = score(section.heading) * weights.heading
      const body = score(section.text) * weights.body
      return { section, index: i + 1, heading, body, score: heading + body }
    }).sort((a, b) => b.score - a.score)
    const best = sections[0]
    const title = score(article.title) * weights.title
    const description = score(article.description) * weights.description
    return [{
      article, best, title, description, score: title + description + (best?.score ?? 0),
    }]
  }).sort((a, b) => b.score - a.score)
  const top = ranked[0]
  const cutoff = threshold(top?.score ?? 0)
  const related = (item: typeof ranked[number]) => !!top?.title && item.article.category === top.article.category
  const selected = ranked.filter(item => qualifies({ score: item.score, related: related(item) }, cutoff)).slice(0, sourceLimit)
  if (observe) {
    // Keep the leading candidates plus any lower-ranked same-category selections.
    const sample = new Set([...ranked.slice(0, 6), ...selected])
    observe({
      scanned, matched: ranked.length, required: required.length, groups: terms.length,
      candidates: Array.from(sample, item => ({
        path: item.article.path, title: item.title, description: item.description, score: item.score,
        heading: item.best?.heading ?? 0, body: item.best?.body ?? 0, section: item.best?.index ?? 0,
        related: related(item),
      })),
    })
  }
  return selected.map(item => articleSource(item.article, item.best?.section, required.flat()))
}
