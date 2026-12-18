import { z } from 'zod'
import { chatStepLimit, ranking, type Ranking } from '../../../shared/ai/trace.js'
import { sourceLimit, weights } from '../../../shared/ai/ranking.js'
import { features } from '../../../shared/explore/features.js'
import { itinerary } from '../../../shared/explore/guide.js'
import { getArticle } from '../../content/catalog.js'
import { getSkillSelection } from '../../content/skills.js'
import { normalizeRoute, skillsPath } from '../pageRoutes.js'
import { valid } from './experiment.js'
import { sharePrefix } from './entry.js'

const version = sharePrefix + '1.'
const maxLength = 4096
const published = (path: string) => getArticle(path)?.status === 'published'
const route = z.strictObject({ kind: z.literal('guide'), steps: itinerary, start: z.int().nonnegative() })
  .refine(data => data.start < data.steps.length)

const feature = z.strictObject({
  kind: z.literal('feature'), feature: z.string(), version: z.int().positive(),
  values: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])),
  compare: z.boolean(), steps: itinerary.optional(),
  spot: z.strictObject({ x: z.number().min(-146).max(146), y: z.number().min(-74).max(74) }).optional(),
}).refine(data => {
  const item = features.find(f => f.id === data.feature && f.version === data.version)
  return !!item && (item.id === 'interactive-cat') === !!data.spot &&
    Object.keys(data.values).length === item.controls.length &&
    item.controls.every(c => valid(c, data.values[c.key]))
})

export const streamParts = ['回答', '可以', '分段', '到达。', '显示', '多久', '一次，', '由界面', '决定。']
export const streamLimit = (ending: string) => ending === '正常完成' ? streamParts.length : 5
const stream = z.strictObject({
  kind: z.literal('stream'), ending: z.enum(['正常完成', '主动停止', '意外断流']),
  display: z.enum(['逐段', '按句', '整段']), count: z.int().nonnegative(),
}).refine(data => data.count <= streamLimit(data.ending))

export const example: Ranking = {
  scanned: 5, matched: 4, groups: 1, required: 1,
  candidates: [
    { path: '示例 A', score: 23, title: 12, description: 5, heading: 4, body: 2, related: true, section: 1 },
    { path: '示例 B', score: 6, title: 0, description: 0, heading: 4, body: 2, related: false, section: 3 },
    { path: '示例 C', score: 2, title: 0, description: 0, heading: 0, body: 2, related: true, section: 2 },
    { path: '示例 D', score: 2, title: 0, description: 0, heading: 0, body: 2, related: false, section: 1 },
  ],
}

const rag = z.strictObject({
  kind: z.literal('rag'), limit: z.int().min(1).max(sourceLimit), minimum: z.int().min(2),
  ranking: ranking.optional(),
}).refine(({ ranking: data, minimum }) => {
  if (!data) return minimum <= (example.candidates[0]?.score ?? 0) + 1
  const { candidates, matched, scanned, groups, required } = data
  if (data.algorithm === 'bm25' ? data.cutoff !== Math.ceil((candidates[0]?.score ?? 0) * .52)
    : data.cutoff !== undefined) return false
  return groups <= 2000 && required <= groups && scanned <= 100000 && matched <= scanned &&
    candidates.length >= Math.min(matched, 6) && candidates.length <= matched &&
    minimum <= Math.max(3, (candidates[0]?.score ?? 0) + 1) &&
    new Set(candidates.map(c => c.path)).size === candidates.length &&
    candidates.every((c, i) => published(c.path) && c.section <= 100000 &&
      c.score === c.title + c.description + c.heading + c.body &&
      c.score <= (candidates[i - 1]?.score ?? Infinity) &&
      (data.algorithm === 'bm25' ? c.score <= 100000 && !c.related && groups <= 32 :
      Object.entries(weights).every(([key, weight]) => {
        const score = c[key as keyof typeof weights]
        return score % weight === 0 && score <= groups * weight
      })))
})
const agent = z.strictObject({
  kind: z.literal('agent'), name: z.enum(['recommendArticles', 'showResumeSection', 'exploreSite', 'unknown']),
  mode: z.enum(['成功', '参数错误', '执行失败']), step: z.int().min(1).max(chatStepLimit), cursor: z.int().nonnegative(),
}).refine(data => data.cursor <= (data.step === chatStepLimit ? 0
  : data.name === 'unknown' || data.mode === '参数错误' ? 1 : data.mode === '执行失败' ? 2 : 3))

const article = z.strictObject({
  kind: z.literal('article'), path: z.string().refine(published),
  view: z.enum(['观察', '实验']), lab: z.enum(['代码高亮', '阅读目录', '静态页面', '接管实验']),
  highlight: z.enum(['高亮', '纯文本', 'HTML']), outline: z.enum(['全部', '仅二级', '当前分组']),
  live: z.boolean(), anchor: z.string().regex(/^[\w-]{1,100}$/).optional(),
  stage: z.enum(['source', 'build', 'html', 'live']).optional(),
  focus: z.string().regex(/^[\w-]{1,100}$/).optional(),
  connected: z.boolean().optional(),
  lit: z.boolean().optional(),
})
const snapshot = z.discriminatedUnion('kind', [feature, route, stream, rag, agent, article])
export type Snapshot = z.infer<typeof snapshot>
export type Shared<K extends Snapshot['kind']> = Extract<Snapshot, { kind: K }>
export type SharedChat = Shared<'stream' | 'rag' | 'agent'>

function encode(data: Snapshot) {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  return version + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function shareUrl(input: Snapshot, current: URL) {
  const data = snapshot.parse(input)
  const path = normalizeRoute(current.pathname)
  const url = new URL('/', current.origin)
  if (data.kind === 'article') url.pathname = normalizeRoute(data.path) + '/'
  else if (published(path)) url.pathname = path + '/'
  else if (path === normalizeRoute(skillsPath)) {
    url.pathname = skillsPath
    const skill = current.searchParams.get('skill')
    if (skill && getSkillSelection(skill).direction) url.searchParams.set('skill', skill)
  }
  url.hash = encode(data)
  if (url.hash.length > maxLength) throw new Error('Share too large')
  return url.href
}

export function readShare(hash: string, path: string): Snapshot | undefined {
  if (hash.length > maxLength || !hash.startsWith(version)) return
  try {
    const raw = atob(hash.slice(version.length).replace(/-/g, '+').replace(/_/g, '/'))
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, c => c.charCodeAt(0)))
    const data = snapshot.parse(JSON.parse(text))
    if (encode(data) !== hash) return
    if (data.kind === 'article' && normalizeRoute(data.path) !== normalizeRoute(path)) return
    return data
  } catch { return }
}
