import { learningLinks, blindPathFor, projectPathFor } from '../../shared/ai/learningLinks'
export const filterPath = learningLinks.filter.lesson
export const rankingPath = learningLinks.ranking.lesson
export const labPath = projectPathFor(learningLinks.ranking.task)
export const retrievalQuestions = {
  'rag-score-boundary': { path: filterPath, title: '阈值会删掉什么' },
  'rag-frozen-ranking': { path: rankingPath, title: '同一批候选，换个顺序' },
} as const
export const questionPath = (ranking: boolean) =>
  blindPathFor((ranking ? learningLinks.ranking : learningLinks.filter).question)
