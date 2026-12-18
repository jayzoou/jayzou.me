import type { TurnTrace } from './chatTrace'

// One public, first-party /api/chat request in Chrome on 2026-12-18.
// Captured on a development page with generation disabled. No live conversation
// is exported. Keep the original readings when the article index changes.
export const publicQuestion = '有哪些关于 RAG 的文章？'
export const publicText = '推荐《RAG · 检索增强生成》。可以展开原文摘录，或打开对应章节。'
export const publicReply: TurnTrace = {
  turn: 1, retry: false, input: 14, history: 1,
  events: [
    { at: 127.8, event: { stage: 'route', mode: 'direct' } },
    { at: 131.8, event: {
      stage: 'search', method: 'search', duration: 62, paths: ['/posts/ai/rag-knowledge-base/'],
      ranking: {
        algorithm: 'bm25', cutoff: 129, scanned: 25, matched: 1, groups: 1, required: 1,
        candidates: [{ path: '/posts/ai/rag-knowledge-base/', title: 101, description: 0,
          heading: 0, body: 147, score: 248, related: false, section: 1 }],
      },
    } },
    { at: 150.7, event: { stage: 'tool', name: 'recommendArticles', number: 1, step: 0, phase: 'input' } },
    { at: 155.6, event: { stage: 'tool', name: 'recommendArticles', number: 1, step: 0, phase: 'result', articles: 1 } },
  ],
  samples: [
    { at: 139.1, chunks: 1, chars: 34, updates: 0, rendered: 0 },
    { at: 174.5, chunks: 1, chars: 34, updates: 1, rendered: 34 },
  ],
  chars: 34, chunks: 1, tools: 1, reads: 1, bytes: 1890, updates: 1, rendered: 34,
  sent: 26.9, headers: 122.8, sse: true, first: 139.1, last: 139.1, streamEnd: 161, outcome: 'complete',
  end: 166.5, firstRender: 174.5, finalRender: 439.4,
}
