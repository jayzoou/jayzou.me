import { z } from 'zod'
import { isIP } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'

const limit = (value: number, max = 100000000) => z.coerce.number().int().min(1).max(max).default(value)
const featureQuota = z.coerce.number().int().min(0).max(100000000).optional()
const money = (value: number) => z.coerce.number().min(0.000001).max(1000000).default(value)
const price = (value: number) => z.coerce.number().positive().max(100000).default(value)
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: limit(8787, 65535),
  CODEX_PRESENCE_PUBLIC_KEY: z.string().optional(),
  AI_ENABLED: z.enum(['true', 'false']).default('true').transform(value => value === 'true'),
  AI_CROSS_REFERENCE: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  AI_SECTION_SEARCH: z.enum(['true', 'false']).default('true').transform(value => value === 'true'),
  BAILIAN_API_KEY: z.string().trim().default(''),
  BAILIAN_BASE_URL: z.url().refine(value => ['https:', 'http:'].includes(new URL(value).protocol), 'Use an HTTP(S) endpoint').default('https://dashscope.aliyuncs.com/compatible-mode/v1'),
  BAILIAN_MODEL: z.string().trim().min(1).default('qwen-plus'),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).max(180000).default(60000),
  MAX_OUTPUT_TOKENS: limit(2000, 8000),
  MAX_CONCURRENT_STREAMS: limit(10, 100),
  AI_USAGE_DB: z.string().trim().min(1).default('.ai-usage.sqlite'),
  DESK_CAT_DB: z.string().trim().min(1).optional(),
  DESK_DAILY_MOOD: z.enum(['true', 'false']).default('true').transform(value => value === 'true'),
  AI_TRUSTED_PROXY: z.string().trim().default('').refine(value => !value || isIP(value) !== 0),
  AI_MAX_BODY_BYTES: limit(131072, 131072),
  AI_SESSION_SECONDS: limit(86400, 2592000),
  AI_SESSION_RPM: limit(4),
  AI_SESSION_DAILY: limit(20),
  AI_IP_RPM: limit(12),
  AI_IP_DAILY: limit(100),
  AI_API_IP_RPM: limit(90),
  AI_SESSION_CONCURRENCY: limit(1, 100),
  AI_IP_CONCURRENCY: limit(3, 100),
  AI_IDEMPOTENCY_SECONDS: limit(300, 86400),
  AI_SESSION_DAILY_TOKENS: limit(120000),
  AI_DAILY_TOKENS: limit(1000000),
  AI_CHAT_DAILY_TOKENS: featureQuota,
  AI_GUIDE_DAILY_TOKENS: featureQuota,
  AI_INSIGHTS_DAILY_TOKENS: featureQuota,
  AI_EVENT_DAILY_TOKENS: featureQuota,
  AI_MAX_TURN_TOKENS: limit(64000, 500000),
  AI_MAX_INPUT_TOKENS: limit(60000, 500000),
  AI_HISTORY_CHARS: z.coerce.number().int().min(2000).max(12000).default(6000),
  AI_MAX_STEPS: limit(3, 3),
  AI_MAX_TOOLS: limit(3, 8),
  AI_CHAT_OUTPUT: limit(900, 8000),
  AI_GUIDE_OUTPUT: limit(400, 8000),
  AI_INSIGHTS_OUTPUT: limit(2000, 8000),
  AI_INSIGHTS_CACHE_SIZE: z.coerce.number().int().min(0).max(256).default(32),
  AI_EVENT_OUTPUT: limit(500, 8000),
  AI_CACHE_CNY_PER_MILLION: z.coerce.number().nonnegative().max(100000).optional(),
  AI_INPUT_CNY_PER_MILLION: price(2),
  AI_OUTPUT_CNY_PER_MILLION: price(8),
  AI_DAILY_CNY: money(0.8),
  AI_MONTHLY_CNY: money(24),
  AI_WARN_PERCENT: limit(70, 100),
  AI_SAVE_PERCENT: limit(90, 100),
  AI_SAVE_OUTPUT: limit(300, 8000),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5000,http://127.0.0.1:5000,http://127.0.0.1:4173').transform(value => value.split(',').map(origin => z.url().parse(origin.trim()))),
  KNOWLEDGE_FILE: z.string().trim().min(1).optional(),
  PROFILE_FILE: z.string().trim().min(1).optional(),
}).refine(c => !c.AI_ENABLED || !!c.BAILIAN_API_KEY, 'Missing BAILIAN_API_KEY')
  .refine(c => (c.AI_CACHE_CNY_PER_MILLION ?? 0) <= c.AI_INPUT_CNY_PER_MILLION, 'Invalid cached input price')
  .refine(c => c.AI_WARN_PERCENT <= c.AI_SAVE_PERCENT, 'Invalid budget thresholds')
export function readConfig(env: NodeJS.ProcessEnv) {
  const result = schema.safeParse(env)
  if (!result.success) throw new Error('Invalid API configuration: ' + result.error.issues.map(issue => issue.path.join('.') || issue.message).join(', '))
  // Only an explicit server-side development environment opts out. A missing
  // NODE_ENV must not disable quotas on an unconfigured deployment.
  const local = env.NODE_ENV === 'development' && ['127.0.0.1', 'localhost', '::1'].includes(result.data.HOST)
  return { ...result.data, enforceModelQuotas: env.NODE_ENV !== 'development',
    CODEX_PRESENCE_PUBLIC_KEY: env.NODE_ENV === 'production' ? result.data.CODEX_PRESENCE_PUBLIC_KEY : undefined,
    presenceFolder: local ? join(env.CODEX_HOME || join(homedir(), '.codex'), 'jayzou-presence') : undefined }
}
export type Config = ReturnType<typeof readConfig>
