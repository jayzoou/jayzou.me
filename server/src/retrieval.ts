import { ragOverview } from '../../shared/ai/discovery.js'
import { passages } from './passages.js'
import { activities } from '../../shared/ai/activities.js'
import type { Knowledge, Source } from '../../shared/ai/contracts.js'
import type { Ranking } from '../../shared/ai/trace.js'
import { sourceLimit } from '../../shared/ai/ranking.js'
import { articleSource, searchArticles, topics, versionedSource } from './knowledge.js'

type Article = Knowledge['articles'][number]
type Section = Article['sections'][number]
const segmenter = new Intl.Segmenter('zh', { granularity: 'word' })
const stop = new Set('意思 什么 为什么 怎么 如何 哪些 一个 两个 这些 这个 那个 是不是 可以 还有 还是 时候 如果 一下 介绍 解释 说说 推荐 文章 博客 笔记 相关 关于 讲讲 有没有 里面 哪里 区别 怎样 为何 一些 继续 刚才 站内 问题 说明 进度 知道 帮我 给我 有什么 能不能 已经 自己 第一 第二 这篇 需要 我们 这样 那么 什么样 一起 只要 结果 例子 简单 说法 举例 详细 通俗 现在 真的 事情 中的 根据 使用 出现 直接 请问 了解 想要 the of to is and a'.split(' '))

const technical = new Set('现在完成时 过去完成时 完成时 完成式 延续 关系从句 状语从句 名词性从句 主谓一致 调用栈 闭包 递归 回调 超时 层级 链表 二分 点赞 阿橘 调用 找文章 死区 原型 作用域 分词 防抖 节流 队列 变量 指针 计数器 计数 倒装 渲染 异步 同步 微任务 循环 重排 重绘 缓存 丢失 定时器'.split(' '))
const synonyms = new Map([
  ['定时器', 'settimeout'], ['少写', '省略'], ['漏写', '省略'], ['省掉', '省略'], ['没写', '省略'], ['忘写', '省略'],
  ['加赞', '点赞'], ['点个赞', '点赞'], ['加一个赞', '点赞'], ['卡住', '超时'], ['撑爆', '容量'], ['溢出', '容量'],
])
const dictionary = new RegExp([...technical, ...synonyms.keys()].join('|'), 'g')

function words(value: string) {
  const tokens: string[] = []
  // ICU splits several common Chinese programming terms into single characters.
  const normalized = value.normalize('NFKC').toLowerCase()
    .replace(/\bvue3\b/g, 'vue 3')
    .replace(/([a-z_$][\w$]*)\s*\.\s*([a-z_$][\w$]*)/g, '$1 $2 $1_$2 ')
    .replace(/(主动|被动)语态/g, ' $1 ')
    .replace(/左右边界/g, '左边界 右边界')
    .replace(/左边界/g, ' 起点 ').replace(/右边界/g, ' 终点 ')
    .replace(dictionary, ' $& ')
  for (const match of normalized.matchAll(/[a-z_$][a-z0-9_$]*|[\p{Script=Han}]+/gu)) {
    const term = match[0]
    if (/^[a-z_$]/.test(term)) {
      if (term.length > 1 && !stop.has(term)) tokens.push(term)
    } else if (technical.has(term) || synonyms.has(term)) {
      tokens.push(synonyms.get(term) ?? term)
    } else for (const { segment } of segmenter.segment(term)) {
      if (segment.length > 1 && !stop.has(segment)) tokens.push(segment)
    }
  }
  return tokens
}

function indexSnapshot(knowledge: Knowledge) {
  const docs: { article: Article; section: Section; number: number; excerpt: string; length: number }[] = []
  const postings = new Map<string, Map<number, number[]>>()
  let total = 0
  for (const article of knowledge.articles) {
    for (const [i, section] of article.sections.entries()) {
      for (const excerpt of passages(section.text)) {
        const lab = activities.find(item => item.path === article.path && item.sections.some(key => key === section.anchor)
          && article.activities?.some(entry => entry.id === item.id))
        const fields = [article.title, article.description, section.heading + ' ' + (lab?.terms ?? ''), excerpt]
        const id = docs.length
        let length = 0
        fields.forEach((field, n) => {
          for (const token of words(field)) {
            let list = postings.get(token)
            if (!list) { list = new Map(); postings.set(token, list) }
            const counts = list.get(id) ?? [0, 0, 0, 0]
            counts[n] = (counts[n] ?? 0) + 1
            list.set(id, counts)
            if (n === 3) length++
          }
        })
        total += length
        docs.push({ article, section, number: i + 1, excerpt, length })
      }
    }
  }
  return { docs, postings, average: total / docs.length || 1 }
}

const indexes = new WeakMap<Knowledge, ReturnType<typeof indexSnapshot>>()
type Candidate = Ranking['candidates'][number]

export function sectionSearch(knowledge: Knowledge, query: string, observe?: (value: Ranking) => void, restrict?: string,
  unit: 'article' | 'passage' = 'article', limit: number = sourceLimit): Source[] {
  let index = indexes.get(knowledge)
  if (!index) { index = indexSnapshot(knowledge); indexes.set(knowledge, index) }
  const { docs, postings, average } = index
  const overview = ragOverview(query)
  const terms = [...new Set(words(overview ? 'rag' : query))].slice(0, 32)
  const tokens = terms.filter(t => !['true', 'false', 'null'].includes(t) || terms.length === 1)
  const unknownIdentifier = tokens.some(t => /^[a-z]/.test(t) && !t.includes('_') && !postings.has(t))
  const qualified = query.toLowerCase().match(/([a-z_$][\w$]*)\s*\.\s*([a-z_$][\w$]*)/)
  const member = qualified && postings.get(qualified[1] + '_' + qualified[2])
  // Keep exact multi-word English phrases meaningful even when stop words are removed.
  const phrases = query.toLowerCase().match(/[a-z]+(?: +[a-z]+)+/g) ?? []
  const identifiers = new Set(query.toLowerCase().match(/[a-z_$][\w$]*/g))
  const scores = new Map<number, { title: number; description: number; heading: number; body: number; hits: number }>()
  for (const token of tokens) {
    const list = postings.get(token)
    if (!list) continue
    const idf = Math.log(1 + (docs.length - list.size + .5) / (list.size + .5))
    for (const [id, fields] of list) {
      const doc = docs[id]
      if (!doc || (overview && doc.section.target) || (restrict && doc.article.path !== restrict)) continue
      const s = scores.get(id) ?? { title: 0, description: 0, heading: 0, body: 0, hits: 0 }
      const tf = fields[3] ?? 0
      if (fields[0]) s.title += idf * 1.2
      if (fields[1]) s.description += idf * .35
      if (fields[2] && doc.number > 1) s.heading += idf * 1.25
      // Give literal identifiers more weight than terms inferred from synonyms.
      s.body += idf * (identifiers.size === 1 && identifiers.has(token) ? 1.25 : 1) * (tf * 2.2) / (tf + 1.2 * (.35 + .65 * doc.length / average))
      if (tf || fields[0] || fields[2]) s.hits++
      scores.set(id, s)
    }
  }
  const matches = new Map<string, { candidate: Candidate; source: Source }>()
  const required = Math.min(3, tokens.length, Math.max(2, Math.ceil(tokens.length * .4)))
  for (const [id, s] of scores) {
    const doc = docs[id]
    if (unknownIdentifier || (member && !member.has(id)) || !doc || s.hits < required || (!s.body && !s.heading)) continue
    const { article, section, number, excerpt } = doc
    if (phrases.some(phrase => section.heading.toLowerCase().includes(phrase))) s.heading += 12
    // A benchmark quoting the question is much weaker than an explanatory passage.
    const penalty = /评测题|考本站|题集|术语题|top-\d+|Hit@|MRR/i.test(excerpt) && !s.title && !s.heading ? .35
      : /[？?][^。！？]{0,30}(?:问题|想一想|后面|接下来|弄清|试试|猜猜)[^。！？]{0,18}。?$/.test(excerpt) ? .7 : 1
    const value = (v: number) => Math.round(v * penalty * 10 * (number === 1 ? .72 : 1) * (.5 + s.hits / tokens.length) * (s.hits === tokens.length ? 1.6 : 1.2))
    const title = value(s.title), description = value(s.description), heading = value(s.heading), body = value(s.body)
    const score = title + description + heading + body
    const path = article.path
    const key = unit === 'article' ? path : JSON.stringify([path, section.anchor, excerpt])
    if (score < (restrict ? 60 : 105) || (matches.get(key)?.candidate.score ?? 0) >= score) continue
    const source = articleSource(article, section, excerpt)
    matches.set(key, { candidate: { path, title, description, heading, body, score, section: number, related: false }, source })
  }
  const ranked = [...matches.values()].sort((a, b) => b.candidate.score - a.candidate.score)
  const cutoff = Math.ceil((ranked[0]?.candidate.score ?? 0) * .52)
  const selected = ranked.filter(r => r.candidate.score >= cutoff).slice(0, limit)
  observe?.({ algorithm: 'bm25', unit, groups: tokens.length, required: tokens.length ? required : 0, cutoff,
    scanned: restrict ? 1 : knowledge.articles.length, matched: ranked.length,
    candidates: ranked.slice(0, 6).map(row => ({
      ...row.candidate, anchor: row.source.anchor, chunkId: versionedSource(knowledge, row.source).chunkId,
      rejected: selected.includes(row) ? undefined : row.candidate.score < cutoff ? 'cutoff' : 'limit',
    })) })
  return selected.map(r => r.source)
}

export function retrieve(knowledge: Knowledge, query: string, observe?: (value: Ranking) => void) {
  // Preserve exact titles, established aliases and simple keyword list ordering.
  const text = query.toLowerCase().trim()
  const exact = knowledge.articles.find(a => a.title.toLowerCase() === text)
  const topic = topics.some(group => group.some(term => text.includes(term)))
  const count = words(text).length
  const keyword = !!exact || (topic && count <= 1)
  if (!keyword) {
    const result = sectionSearch(knowledge, query, observe)
    if (result.length || (count > 1 && !topic)) return result
  }
  const matches = searchArticles(knowledge, query, observe)
  if (!exact || matches[0]?.path === exact.path) return matches
  return [articleSource(exact), ...matches.filter(s => s.path !== exact.path)].slice(0, sourceLimit)
}
