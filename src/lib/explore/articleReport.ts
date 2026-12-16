import { z } from 'zod'

const count = z.int().nonnegative()
const path = z.string().startsWith('/posts/')
const snippet = z.string().max(800)
export const compilation = z.strictObject({
  titleLine: snippet.optional(), path, bytes: count, lines: count, moduleBytes: count, paragraphs: count,
  blocks: count, language: z.string().max(48), highlighted: count, spans: count,
  anchors: z.array(z.strictObject({ level: z.string().regex(/^h[123]$/), line: count, id: snippet })).max(5),
  headings: count, generated: count, suppliedTitle: z.boolean(),
})
export type Compilation = z.infer<typeof compilation>

export const articleReport = compilation.extend({
  page: z.strictObject({
    bytes: count, title: z.string(), canonical: z.string(), description: z.string(),
    sections: count, blocks: count, html: snippet, heading: snippet,
    code: z.array(z.array(z.strictObject({
      value: snippet, color: z.string().regex(/^#[\da-f]{6,8}$/i).optional(),
    })).max(80)).max(6),
  }).optional(),
})
export type ArticleReport = z.infer<typeof articleReport>
