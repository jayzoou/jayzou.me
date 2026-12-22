import { articleMethods, articleTopics, featuredOrder, methodIds, topicIds, topicMap, type ArticleTopic, type ArticleMethod } from '../content/catalog'
import { articlePointId } from './pageRoutes'
import { publishedGroups, type ArticleRow } from './articleList'

export type FilterId = ArticleTopic | ArticleMethod
type Pair = readonly [FilterId, FilterId]
export const directions: readonly Pair[] = topicMap.axes
const legacy: readonly Pair[] = [['evidence', 'tools'], ['experiment', 'training']]
const filterIds: FilterId[] = [...topicIds, ...methodIds]
const filters = { ...articleTopics, ...articleMethods }

export function isTopic(id: FilterId): id is ArticleTopic {
  return id in articleTopics
}

export const weight = ({ article }: ArticleRow, id: FilterId) =>
  (isTopic(id) ? article.topics?.[id] : article.methods?.[id]) ?? 0
export const topicName = (id: FilterId) => filters[id].label

function dot(a: ArticleRow, b: ArticleRow) {
  return topicIds.reduce((sum, id) => sum + weight(a, id) * weight(b, id), 0)
}

// Keep catalog order for ties. The display order only affects the map.
export const points = publishedGroups.flatMap(group => group.rows).map(row => {
  const primary = topicIds.find(id => weight(row, id) === 3)
  if (!primary) throw new Error('Missing primary topic for ' + row.article.path)
  return {
    ...row, primary, id: articlePointId(row.article.path),
    label: row.article.title,
    length: Math.sqrt(dot(row, row)),
  }
})
export type ArticlePoint = typeof points[number]
export type Selection =
  | { kind: 'topic'; ids: readonly FilterId[] }
  | { kind: 'mix'; ids: Pair; percent: number }
  | { kind: 'near'; point: ArticlePoint }

export const initial: Selection = { kind: 'topic', ids: ['coding'] }

// Keep previously shared weighted comparisons adjustable at their original URL.
export function visibleAxes(selection: Selection) {
  return directions.map((pair, i) => selection.kind === 'mix' && selection.ids[0] === legacy[i][0] ? legacy[i] : pair)
}

export function matchesTopics(ids: readonly FilterId[]) {
  return points.filter(row => ids.every(id => weight(row, id)))
}

export function relatedTopics(id: FilterId) {
  const hits = matchesTopics([id])
  const best = (other: FilterId) => Math.max(...hits.map(row => weight(row, other)))
  return filterIds.filter(other => other !== id && best(other) > 0)
    .sort((a, b) => best(b) - best(a))
}

export function rank(selection: Selection) {
  if (selection.kind === 'near') {
    const source = selection.point
    const similar = points.filter(row => row !== source && dot(row, source) > 0).map(row => {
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
    return points.map(row => {
      const a = weight(row, left) * (100 - ratio)
      const b = weight(row, right) * ratio
      const reason = (a + b) / 100 + ' 分 · ' + ids.filter(id => id === left ? a : b).map(topicName).join('、')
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
  const ids: FilterId[] = []
  for (const value of params.getAll('topic')) {
    const id = filterIds.find(id => id === value)
    if (id && !ids.includes(id) && matchesTopics([...ids, id]).length) ids.push(id)
    if (ids.length === 2) break
  }
  const pair = [...directions, ...legacy].find(pair => pair.every(id => ids.includes(id)))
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
