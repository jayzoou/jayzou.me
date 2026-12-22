import { articleTopics, featuredOrder, topicIds, type ArticleTopic } from '../content/catalog'
import { articlePointId } from './pageRoutes'
import { publishedGroups, type ArticleRow } from './articleList'

type Pair = readonly [ArticleTopic, ArticleTopic]
export const directions: readonly Pair[] = [['evidence', 'tools'], ['experiment', 'training']]

export const weight = (row: ArticleRow, id: ArticleTopic) => row.article.topics?.[id] ?? 0
export const topicName = (id: ArticleTopic) => articleTopics[id].label

function dot(a: ArticleRow, b: ArticleRow) {
  return topicIds.reduce((sum, id) => sum + weight(a, id) * weight(b, id), 0)
}

// Keep catalog order for ties. The display order only affects the map.
const rows = publishedGroups.flatMap(group => group.rows).map(row => {
  const primary = topicIds.find(id => weight(row, id) === 3)
  if (!primary) throw new Error('Missing primary topic for ' + row.article.path)
  return {
    ...row, primary, id: articlePointId(row.article.path),
    label: row.article.point?.label ?? topicName(primary),
    length: Math.sqrt(dot(row, row)),
  }
})
export type ArticlePoint = typeof rows[number]
export const points = [...rows].sort((a, b) => (a.article.point?.order ?? Infinity) - (b.article.point?.order ?? Infinity))
export type Selection =
  | { kind: 'topic'; ids: ArticleTopic[] }
  | { kind: 'mix'; ids: Pair; percent: number }
  | { kind: 'near'; point: ArticlePoint }

export const initial: Selection = { kind: 'topic', ids: ['evidence'] }

export function matchesTopics(ids: readonly ArticleTopic[]) {
  return rows.filter(row => ids.every(id => weight(row, id)))
}

export function relatedTopics(id: ArticleTopic) {
  const hits = matchesTopics([id])
  const best = (other: ArticleTopic) => Math.max(...hits.map(row => weight(row, other)))
  return topicIds.filter(other => other !== id && best(other) > 0)
    .sort((a, b) => best(b) - best(a))
}

export function rank(selection: Selection) {
  if (selection.kind === 'near') {
    const source = selection.point
    const similar = rows.filter(row => row !== source && dot(row, source) > 0).map(row => {
      const score = dot(row, source) / (source.length * row.length)
      const shared = topicIds.filter(id => weight(row, id) && weight(source, id))
      return { ...row, score, reason: '同样涉及' + shared.map(topicName).join('、') }
    }).sort((a, b) => b.score - a.score)
    return [{ ...source, score: 1, reason: '当前文章' }, ...similar.slice(0, 2)]
  }

  const { ids } = selection
  if (selection.kind === 'mix') {
    const [left, right] = ids
    const ratio = selection.percent
    // Integer contributions keep exact ties stable while the slider moves.
    return rows.map(row => {
      const a = weight(row, left) * (100 - ratio)
      const b = weight(row, right) * ratio
      const reason = ids.filter(id => id === left ? a : b).map(topicName).join('、')
      return { ...row, score: (a + b) / 100, reason }
    }).filter(row => row.score > 0)
      .sort((a, b) => b.score - a.score || weight(b, left) - weight(a, left)).slice(0, 3)
  }

  const order = (row: ArticleRow) => featuredOrder(row.article) ?? Number.MAX_SAFE_INTEGER
  return matchesTopics(ids).map(row => ({
    ...row, score: selection.ids.reduce<number>((sum, id) => sum + weight(row, id), 0), reason: '',
  })).sort((a, b) => b.score - a.score || order(a) - order(b))
}

export function readSelection(params: URLSearchParams): Selection | undefined {
  const point = points.find(p => p.id === params.get('near'))
  if (point) return { kind: 'near', point }
  const ids: ArticleTopic[] = []
  for (const value of params.getAll('topic')) {
    const id = topicIds.find(id => id === value)
    if (id && !ids.includes(id) && matchesTopics([...ids, id]).length) ids.push(id)
    if (ids.length === 2) break
  }
  const pair = directions.find(pair => pair.every(id => ids.includes(id)))
  const mix = params.get('mix')
  if (pair && mix && /^(?:[0-9]{1,2}|100)$/.test(mix)) {
    return { kind: 'mix', ids: pair, percent: ids[0] === pair[0] ? Number(mix) : 100 - Number(mix) }
  }
  return ids.length ? { kind: 'topic', ids } : undefined
}

export function spaceParams(search: string, selection?: Selection) {
  const params = new URLSearchParams(search)
  for (const key of ['topic', 'near', 'mix']) params.delete(key)
  if (selection?.kind === 'near') params.set('near', selection.point.id)
  else if (selection) {
    for (const id of selection.ids) params.append('topic', id)
    if (selection.kind === 'mix') params.set('mix', String(selection.percent))
  }
  return params
}
