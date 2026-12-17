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
  version: z.string().min(1).max(128).optional(),
  path: localPath,
  anchor: z.string().regex(/^[\w-]*$/),
})
const activitySchema = z.object({ id: z.enum(['likes', 'loop']), anchor: text, capability: text })
export const sourceSchema = sourceReferenceSchema.extend({
  activity: activitySchema.optional(),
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
export const knowledgeSchema = z.object({
  version: z.string().min(1),
  articles: z.array(z.object({
    path: localPath, title: text, description: z.string().max(4000), category: text,
    activities: z.array(activitySchema).optional(),
    sections: z.array(z.object({ anchor: z.string().regex(/^[\w-]*$/), heading: text, text: z.string().max(30000) })),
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
export const artifactSchema = z.object({
  id: z.literal('debounce'), title: text, simulated: z.literal(true),
  files: z.object({ '/App.tsx': z.string().max(20000), '/styles.css': z.string().max(5000) }),
})
export const resumeResultSchema = z.object({ section: sectionSchema, profile: profileSchema })
export const recommendationsSchema = z.object({ articles: z.array(sourceSchema).max(5) })
export const eventLoopHelpSchema = z.object({ text: z.string().trim().min(1).max(600) })

export const grammarHelpPath = '/api/articles/grammar-theater/help'
export const tenseExplanationLimit = 600
export const grammarRewriteLimit = 2000
export const grammarReasoningLimit = 600
export const grammarHelpRequestSchema = z.discriminatedUnion('exercise', [
  z.strictObject({ exercise: z.literal('tense-reference'), answer: z.string().trim().min(1).max(tenseExplanationLimit) }),
  z.strictObject({
    exercise: z.enum(['rewrite-handoff', 'rewrite-release']),
    answer: z.string().trim().min(1).max(grammarRewriteLimit),
    reasoning: z.string().trim().max(grammarReasoningLimit).optional(),
  }),
  z.strictObject({
    exercise: z.enum([
      'revise-sentence-pattern', 'revise-be-participle', 'revise-noun-phrase', 'revise-modifier-position', 'revise-comparison',
      'revise-participle', 'revise-voice', 'revise-modality', 'revise-counterfactual', 'revise-verb-pattern',
      'revise-parallelism', 'revise-agreement', 'revise-embedded-question', 'revise-adverb-clause', 'revise-relative-clause', 'revise-inversion',
      'reduce-clause', 'reduce-relative', 'reduce-noun', 'reduce-adverb',
    ]),
    answer: z.string().trim().min(1).max(grammarRewriteLimit),
    reasoning: z.string().trim().min(1).max(grammarReasoningLimit),
  }),
])
export const grammarHintSchema = z.strictObject({
  criterion: z.enum([
    'reference', 'sequence', 'form', 'roles', 'scope', 'meaning', 'readability', 'relation',
    'sentencePattern', 'nounPhrase', 'comparison',
    'participle', 'voice', 'modality', 'verbPattern', 'parallelism', 'agreement', 'wordOrder',
  ]),
  text: z.string().trim().min(1).max(180).regex(/^[^\r\n]+$/),
})
export const grammarHelpResponseSchema = z.discriminatedUnion('source', [
  grammarHintSchema.extend({ source: z.literal('ai') }),
  grammarHintSchema.extend({ source: z.literal('author') }),
])
export type GrammarHelpRequest = z.infer<typeof grammarHelpRequestSchema>
export type GrammarHint = z.infer<typeof grammarHintSchema>
export type GrammarHelpResponse = z.infer<typeof grammarHelpResponseSchema>

export type Source = z.infer<typeof sourceSchema>
export type SourceReference = z.infer<typeof sourceReferenceSchema>
export type Profile = z.infer<typeof profileSchema>
export type Knowledge = z.infer<typeof knowledgeSchema>
export type KnowledgeShard = z.infer<typeof knowledgeShardSchema>
export type KnowledgeIndex = z.infer<typeof knowledgeIndexSchema>
export type Insight = z.infer<typeof insightSchema>
export type Artifact = z.infer<typeof artifactSchema>
export type Section = z.infer<typeof sectionSchema>
export type PortfolioTools = {
  exploreSite: { input: SiteInput; output: SiteResult }
  showResumeSection: { input: { section: Section }; output: z.infer<typeof resumeResultSchema> }
  recommendArticles: { input: { query: string }; output: z.infer<typeof recommendationsSchema> }
  openInteractiveDemo: { input: { topic: string }; output: Artifact }
}
export type PortfolioMessage = UIMessage<
  { contractVersion: string; direct?: boolean; localStudy?: boolean; study?: Study; references?: SourceReference[]; continued?: boolean; reference?: SourceReference; newTopic?: boolean },
  { reading: Source[]; insight: Insight; progress: { label: string }; eventLoopHelp: z.infer<typeof eventLoopHelpSchema> },
  PortfolioTools
>

export type ExploreMessage = UIMessage<PortfolioMessage['metadata'], { proposal: Proposal }, PortfolioTools>
