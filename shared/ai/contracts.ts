import type { Study } from './study.js'
import type { SiteInput, SiteResult } from './siteTool.js'
import type { Proposal } from '../explore/proposal.js'
import { z } from 'zod'
import type { UIMessage } from 'ai'

export const contractVersion = '1' as const
const text = z.string().trim().min(1).max(4000)
const localPath = z.string().regex(/^\/posts\/[\w/-]+\/$/)
export const sectionSchema = z.enum(['overview', 'skills', 'experience', 'education', 'projects'])
export const sourceReferenceSchema = z.object({
  chunkId: z.string().regex(/^[\w-]{1,64}$/).optional(),
  version: z.string().min(1).max(128).optional(),
  path: localPath,
  anchor: z.string().regex(/^[\w-]*$/),
})
const blockId = z.string().regex(/^[pc][1-9]\d{0,5}-[a-f0-9]{10}$/)
const offset = z.number().int().min(0).max(100000)
const position = { block: blockId, start: offset, end: offset }
const articleLocation = { path: localPath, version: z.string().min(1).max(128), anchor: z.string().regex(/^[\w-]+$/) }
export const selectionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...articleLocation, kind: z.literal('section') }),
  z.strictObject({ ...articleLocation, kind: z.literal('activity'), id: z.enum(['likes', 'loop']) }),
  z.strictObject({ ...articleLocation, kind: z.literal('paragraph'), ...position }),
  z.strictObject({ ...articleLocation, kind: z.literal('code'), ...position }),
])
export type ArticleSelection = z.infer<typeof selectionSchema>
const activitySchema = z.object({ id: z.enum(['likes', 'loop']), anchor: text, capability: text })
export const sourceSchema = sourceReferenceSchema.extend({
  activity: activitySchema.optional(),
  showGuide: z.boolean().optional(),
  position: z.object({ ...position, through: blockId.optional() }).optional(),
  title: text,
  description: z.string().max(4000),
  heading: text.optional(),
  excerpt: z.string().max(1200),
})
const publicLinks = z.array(z.object({ label: text, url: z.url().regex(/^https:\/\//) })).max(10)
export const profileSchema = z.object({
  name: text,
  intro: text,
  skills: z.array(text).max(50),
  experience: z.array(text).max(30),
  education: z.array(text).max(20),
  projects: z.array(text).max(30),
  links: publicLinks,
})
// A correction identifies a published record. Only the server supplies its evidence.
const decisionId = z.enum(['order', 'ranking', 'context', 'sampling', 'candidates', 'agent', 'site', 'tutorial', 'crossResults', 'crossReplay', 'crossDefault'])
export const decisionRef = z.strictObject({ id: decisionId, version: z.string().min(1).max(128) })
const decisionLabel = z.object({
  id: decisionId, title: text, kind: z.enum(['历史实验', '本站实现', '教程示例', '一般建议']),
})
const proof = z.object({ label: text, anchor: z.string().regex(/^[\w-]+$/), quote: text })
const recordSchema = decisionLabel.extend({ answer: text, limit: text, evidence: z.array(proof).min(1).max(6) })
const decisionPath = localPath.or(z.literal('/projects/'))
const option = decisionLabel.extend({ path: decisionPath, preview: proof })
export const decisionCard = decisionLabel.extend({
  version: decisionRef.shape.version, path: decisionPath, evidence: recordSchema.shape.evidence,
  alternatives: z.array(option).max(decisionId.options.length - 1),
})
const recoveryTarget = z.enum(['coach', 'code', 'explain'])
export const recoveryChoice = z.strictObject({ version: decisionRef.shape.version, target: recoveryTarget })
export const recoveryCard = recoveryChoice.extend({ target: recoveryTarget.or(z.literal('choose')) })
export type RecoveryChoice = z.infer<typeof recoveryChoice>
export type RecoveryCard = z.infer<typeof recoveryCard>
export type DecisionRef = z.infer<typeof decisionRef>
export type DecisionCard = z.infer<typeof decisionCard>
export type DecisionRecord = z.infer<typeof recordSchema>

// The browser can only reselect opaque IDs from the two original groups.
const proofId = z.string().regex(/^[a-f0-9]{24}$/)
export const compareEdit = z.strictObject({
  version: decisionRef.shape.version,
  picks: z.tuple([proofId.nullable(), proofId.nullable()]),
})
const compareProof = z.strictObject({
  id: proofId, heading: text, quote: z.string().min(1).max(600),
  location: z.union([z.literal('bm25'), sourceReferenceSchema]),
})
const compareGroup = z.strictObject({
  label: text, selected: proofId.nullable(), choices: z.array(compareProof).max(4),
})
export const compareCard = z.strictObject({
  version: decisionRef.shape.version,
  groups: z.tuple([compareGroup, compareGroup]),
})
export type CompareEdit = z.infer<typeof compareEdit>
export type CompareCard = z.infer<typeof compareCard>
export type CompareProof = z.infer<typeof compareProof>

export const knowledgeSchema = z.object({
  version: z.string().min(1),
  articles: z.array(z.object({
    path: localPath, title: text, description: z.string().max(4000), category: text,
    aliases: z.array(text).optional(),
    catalog: z.object({
      fields: z.array(text),
      work: z.boolean(),
      publicationOrder: z.number().int().positive().optional(),
      part: text.optional(),
      startAt: text.optional(),
      searchTarget: z.object({ term: text, part: text, startAt: text }).optional(),
    }).optional(),
    featuredOrder: z.number().optional(),
    decisions: z.array(recordSchema).optional(),
    activities: z.array(activitySchema).optional(),
    blocks: z.array(z.object({
      id: blockId, anchor: z.string().min(1), text: z.string().min(1).max(100000), quote: z.number().int().positive().optional(),
    })).optional(),
    sections: z.array(z.object({ anchor: z.string().regex(/^[\w-]*$/), heading: text, text: z.string().max(30000),
      target: z.strictObject({ node: text, view: z.enum(['ingest', 'answer', 'verify']), step: z.int().nonnegative(), revision: text }).optional(),
    })),
  })),
})
export const knowledgeShardSchema = z.object({ category: text, articles: knowledgeSchema.shape.articles })
export const knowledgeIndexSchema = z.object({
  version: z.string().min(1),
  shards: z.array(z.object({
    file: z.string().regex(/^knowledge\/[\w-]+\.json$/),
    category: text,
    articleCount: z.number().int().nonnegative(),
    paths: z.array(localPath),
  })),
})
export const insightSchema = z.object({
  articlePath: localPath,
  contentVersion: text,
  points: z.tuple([text, text, text]),
  nodes: z.array(z.object({ id: z.string().regex(/^n\d+$/), label: z.string().max(120), parentId: z.string().regex(/^n\d+$/).nullable() })).min(1).max(12),
  sources: z.array(sourceSchema).max(5),
}).superRefine((value, context) => {
  const parents = new Map(value.nodes.map(node => [node.id, node.parentId]))
  if (parents.size !== value.nodes.length || value.nodes.filter(node => node.parentId === null).length !== 1) {
    context.addIssue({ code: 'custom', message: 'Mindmap must have unique nodes and one root' })
    return
  }
  for (const node of value.nodes) {
    const seen = new Set<string>()
    let id: string | null = node.id
    while (id !== null) {
      if (seen.has(id) || !parents.has(id)) { context.addIssue({ code: 'custom', message: 'Mindmap contains a cycle or missing parent' }); return }
      seen.add(id)
      id = parents.get(id) ?? null
    }
  }
})
export const resumeResultSchema = z.object({ section: sectionSchema, profile: profileSchema })
export const recommendationsSchema = z.object({ articles: z.array(sourceSchema).max(5) })
export const eventLoopHelpSchema = z.object({ text: z.string().trim().min(1).max(600) })

export type Source = z.infer<typeof sourceSchema>
export type SourceReference = z.infer<typeof sourceReferenceSchema>

// Only public identifiers cross the turn boundary, never the excerpt or client-supplied metadata.
export function sourceReference({ path, anchor, version, chunkId }: SourceReference): SourceReference {
  return { path, anchor, version, chunkId }
}
export type Profile = z.infer<typeof profileSchema>
export type Knowledge = z.infer<typeof knowledgeSchema>
export type KnowledgeShard = z.infer<typeof knowledgeShardSchema>
export type KnowledgeIndex = z.infer<typeof knowledgeIndexSchema>
export type Insight = z.infer<typeof insightSchema>
export type Section = z.infer<typeof sectionSchema>
export type PortfolioTools = {
  exploreSite: { input: SiteInput; output: SiteResult }
  showResumeSection: { input: { section: Section }; output: z.infer<typeof resumeResultSchema> }
  recommendArticles: { input: { query: string }; output: z.infer<typeof recommendationsSchema> }
}
// Keep an outdated ID readable so the client can offer a safe fallback.
export const verificationSchema = z.strictObject({
  id: z.string().min(1).max(64), revision: z.int().positive(), version: z.string().min(1).max(128),
})
export type VerificationRef = z.infer<typeof verificationSchema>

export type PortfolioMessage = UIMessage<
  { contractVersion: string; direct?: boolean; recovery?: RecoveryCard; redirectGoal?: RecoveryChoice; comparison?: CompareCard; reselect?: CompareEdit; decision?: DecisionCard; correction?: DecisionRef; verification?: VerificationRef; localStudy?: boolean; study?: Study; references?: SourceReference[]; continued?: boolean; reference?: SourceReference; newTopic?: boolean },
  { reading: Source[]; insight: Insight; progress: { label: string }; eventLoopHelp: z.infer<typeof eventLoopHelpSchema> },
  PortfolioTools
>

export type ExploreMessage = UIMessage<PortfolioMessage['metadata'], { proposal: Proposal }, PortfolioTools>
