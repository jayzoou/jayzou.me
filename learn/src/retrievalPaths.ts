export const filterPath = '/courses/retrieval-decisions/filter/'
export const rankingPath = '/courses/retrieval-decisions/ranking/'
export const labPath = '/projects/?lesson=rag-ranking'
export const retrievalQuestions = {
  'rag-score-boundary': { path: filterPath, title: '阈值会删掉什么' },
  'rag-frozen-ranking': { path: rankingPath, title: '同一批候选，换个顺序' },
} as const
export const questionPath = (ranking: boolean) =>
  '/practice/?id=' + (ranking ? 'rag-frozen-ranking' : 'rag-score-boundary') + '&mode=blind'
