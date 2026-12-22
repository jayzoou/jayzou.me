// Public navigation only. Do not build links from the current URL or a learner's records.
export type LearningLink = {
  article: string
  lesson: string
  task?: string
  question?: string
}
const sdk = '/posts/ai/llm-sse-to-ai-sdk/'
const rag = '/posts/ai/rag-knowledge-base/'
const agent = '/posts/ai/agent-loop-guardrails-mcp/'
const research = '/posts/ai/research-agent-or-tools/'
const orders = '/posts/ai/codex-order-lab/'
const markdown = '/posts/frontend/streaming-markdown/'
export const learningLinks = {
  stream: {
    article: '/posts/ai/llm-sse-streaming-chat/', lesson: '/courses/reliable-chat/stream/#preview',
    task: 'stream', question: 'day1-history',
  },
  diagnosis: {
    article: rag + '#rag=verify.diagnose.0.5.000000000', lesson: '/courses/grounded-answers/verify/#diagnose',
    task: 'rag-diagnosis', question: 'rag-first-failure',
  },
  loop: {
    article: agent + '#agent-pair', lesson: '/courses/research-agent/loop/',
    task: 'guard-call', question: 'agent-loop-receipt',
  },
  read: {
    article: agent + '#agent-choose', lesson: '/courses/research-agent/read/',
    task: 'reading-state', question: 'agent-page-gap',
  },
  checkpoint: {
    article: research + '#heading-2', lesson: '/courses/research-agent/resume/',
    task: 'resume-run', question: 'agent-resume-gate',
  },
  report: {
    article: agent + '#heading-8', lesson: '/courses/research-agent/report/',
    task: 'audit-claim', question: 'agent-source-claim',
  },
  review: {
    article: research + '#heading-2', lesson: '/courses/research-agent/review/',
    task: 'audit-claim', question: 'agent-review-change',
  },
  hosts: {
    article: research, lesson: '/courses/research-agent/hosts/',
    task: 'guard-call', question: 'agent-host-boundary',
  },
  grading: {
    article: sdk + '#coach-score', lesson: '/courses/interview-coach/grading/',
    task: 'coach-score', question: 'coach-grade-proof',
  },
  receipt: { article: sdk + '#heading-6', lesson: '/courses/reliable-chat/lost-ack/', task: 'lost-ack' },
  conflict: { article: sdk + '#heading-6', lesson: '/courses/reliable-chat/conflict/', task: 'conflict' },
  chunks: { article: '/posts/frontend/react-for-vue/', lesson: '/courses/reliable-chat/chunks/', task: 'chunks' },
  split: { article: markdown, lesson: '/courses/streaming-markdown/split/' },
  flush: {
    article: markdown, lesson: '/courses/streaming-markdown/flush/',
    task: 'stream-frame', question: 'stream-frame-tail',
  },
  ranking: {
    article: rag + '#heading-4', lesson: '/courses/retrieval-decisions/ranking/',
    task: 'rag-ranking', question: 'rag-frozen-ranking',
  },
  filter: {
    article: rag + '#heading-4', lesson: '/courses/retrieval-decisions/filter/',
    task: 'rag-ranking', question: 'rag-score-boundary',
  },
  versions: {
    article: rag, lesson: '/courses/grounded-answers/versions/',
    task: 'cite-version', question: 'rag-citation-version',
  },
  rewrite: {
    article: rag + '#heading-4', lesson: '/courses/retrieval-decisions/rewrite/',
    task: 'scope-query', question: 'rag-rewrite-scope',
  },
  metrics: {
    article: rag + '#rag=verify.diagnose.0.5.000000000', lesson: '/courses/retrieval-decisions/metrics/',
    task: 'measure-proof', question: 'rag-group-recall',
  },
  compare: {
    article: '/posts/ai/full-context-or-retrieval/', lesson: '/courses/retrieval-decisions/compare/',
    task: 'next-search', question: 'rag-exception-loop',
  },
  attention: {
    article: '/posts/ai/how-attention-works/', lesson: '/courses/attention-lab/mask/',
    task: 'transfer-mask', question: 'attention-visible-row',
  },
  latency: {
    article: '/posts/ai/context-first-text/', lesson: '/courses/attention-lab/latency/',
    task: 'transfer-stream', question: 'prefill-prefix-control',
  },
  client: {
    article: orders + '#heading-7', lesson: '/courses/python-lab/client/',
    task: 'transfer-client', question: 'python-import-boundary',
  },
  adapter: {
    article: research + '#heading-3', lesson: '/courses/python-lab/tools/',
    task: 'transfer-source', question: 'rag-draft-scope',
  },
  terminal: {
    article: '/posts/ai/llm-sse-streaming-chat/#stream-broken', lesson: '/courses/python-lab/stream/',
    task: 'transfer-stream', question: 'stream-terminal-proof',
  },
  generation: {
    article: orders + '#heading-9', lesson: '/courses/interview-lab/rounds/',
    task: 'transfer-stream', question: 'frontend-switch-request',
  },
} as const satisfies Record<string, LearningLink>
export type LearningKey = keyof typeof learningLinks
export const publicPaths: readonly LearningLink[] = Object.values(learningLinks)
export const projectPathFor = (task: string) => '/projects/?lesson=' + task
export const blindPathFor = (question: string) => '/practice/?id=' + question + '&mode=blind'

export function checkPublicLinks(paths: readonly LearningLink[]) {
  const lessons = new Set<string>()
  const questions = new Set<string>()
  for (const { article, lesson, task, question } of paths) {
    if (!/^\/posts\/[a-z0-9-]+\/[a-z0-9-]+\/(?:#[a-z0-9-]+|#rag=verify\.diagnose\.0\.5\.000000000)?$/.test(article) ||
        !/^\/courses\/[a-z0-9-]+\/[a-z0-9-]+\/(?:#[a-z0-9-]+)?$/.test(lesson) ||
        (task !== undefined && !/^[a-z0-9-]+$/.test(task)) ||
        (question !== undefined && (!task || !/^[a-z0-9-]+$/.test(question) || questions.has(question))))
      throw Error('无效或重复的公开学习目标 ' + lesson)
    const path = lesson.replace(/#.*$/, '')
    if (lessons.has(path)) throw Error('重复的课节入口 ' + path)
    lessons.add(path)
    if (question) questions.add(question)
  }
}
