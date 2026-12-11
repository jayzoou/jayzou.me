import type { Episode } from './Theater'
import {
  activePassiveVoice, adverbClauses, beEmptyVerb, clauseReduction, comparativeRestore, conditionalMood, fivePatterns,
  gerundInfinitive, inversion, modalVerbs, modifierPosition, nounClauses, nounPhraseSlots,
  parallelCoordination, participleRoles, reducedAdverbClauses, reducedNounClauses, reducedRelatives,
  relativeClauses, releaseRewrite, subjectVerbAgreement, tenseReference,
} from './episodes'

export interface EpisodeProgress {
  storageKey: string
  stepCount: number
}

const entries: readonly (readonly [string, Episode])[] = [
  ['/posts/english/grammar-theater/five-patterns', fivePatterns],
  ['/posts/english/grammar-theater/be-empty-verb', beEmptyVerb],
  ['/posts/english/grammar-theater/noun-phrase-slots', nounPhraseSlots],
  ['/posts/english/grammar-theater/modifier-position', modifierPosition],
  ['/posts/english/grammar-theater/comparative-restore', comparativeRestore],
  ['/posts/english/grammar-theater/tense-reference', tenseReference],
  ['/posts/english/grammar-theater/participle-roles', participleRoles],
  ['/posts/english/grammar-theater/active-passive-voice', activePassiveVoice],
  ['/posts/english/grammar-theater/modal-verbs', modalVerbs],
  ['/posts/english/grammar-theater/conditional-mood', conditionalMood],
  ['/posts/english/grammar-theater/gerund-infinitive', gerundInfinitive],
  ['/posts/english/grammar-theater/parallel-coordination', parallelCoordination],
  ['/posts/english/grammar-theater/subject-verb-agreement', subjectVerbAgreement],
  ['/posts/english/grammar-theater/noun-clauses', nounClauses],
  ['/posts/english/grammar-theater/adverb-clauses', adverbClauses],
  ['/posts/english/grammar-theater/relative-clauses', relativeClauses],
  ['/posts/english/grammar-theater/inversion', inversion],
  ['/posts/english/grammar-theater/clause-reduction', clauseReduction],
  ['/posts/english/grammar-theater/reduced-relatives', reducedRelatives],
  ['/posts/english/grammar-theater/reduced-noun-clauses', reducedNounClauses],
  ['/posts/english/grammar-theater/reduced-adverb-clauses', reducedAdverbClauses],
  ['/posts/english/grammar-theater/release-rewrite', releaseRewrite],
]

// 分类页进度标记的数据源：文章路径 → 剧场存储键与幕数。
export const theaterProgress: Readonly<Record<string, EpisodeProgress>> = Object.fromEntries(
  entries.map(([path, episode]) => [path, { storageKey: episode.storageKey, stepCount: episode.steps.length }]))
