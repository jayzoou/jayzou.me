import { z } from 'zod'

export const siteQuestion = '这个网站是怎么做的？'
export const siteTopic = z.enum([
  'overview', 'interactive-cat', 'skill-connections', 'stream', 'rag', 'agent', 'article', 'input', 'navigation',
])
export type SiteId = z.infer<typeof siteTopic>

// A card is a reference. Neither the model nor restored history supplies a URL or executable action.
export const siteInput = z.strictObject({
  topic: siteTopic,
  action: z.enum(['open', 'locate', 'related', 'guide']),
})
export type SiteInput = z.infer<typeof siteInput>
export const siteResult = siteInput.extend({
  related: z.array(siteTopic).max(4),
  explanation: z.string().max(600),
})
export type SiteResult = z.infer<typeof siteResult>
