import type { Episode } from './Theater'

export const fivePatterns: Episode = {
  storageKey: 'jay-grammar-five-patterns-v1',
  steps: [
    { id: 'hook', actions: ['verb', 'length'] },
    { id: 'hook-result', actions: ['continue'] },
    { id: 'elements', actions: ['continue'] },
    { id: 'transitive', actions: ['continue'] },
    { id: 'dative', actions: ['continue'] },
    { id: 'linking', actions: ['continue'] },
    { id: 'complement', actions: ['continue'] },
    { id: 'drill', actions: ['continue'] },
    { id: 'complete', actions: [] },
  ],
}

export const beEmptyVerb: Episode = {
  storageKey: 'jay-grammar-be-empty-verb-v1',
  steps: [
    { id: 'hook', actions: ['passive', 'state', 'unknown'] },
    { id: 'hook-result', actions: ['continue'] },
    { id: 'adjective', actions: ['continue'] },
    { id: 'progressive', actions: ['continue'] },
    { id: 'passive', actions: ['continue'] },
    { id: 'judge', actions: ['continue'] },
    { id: 'payoff', actions: ['continue'] },
    { id: 'complete', actions: [] },
  ],
}

export const nounPhraseSlots: Episode = {
  storageKey: 'jay-grammar-noun-phrase-slots-v1',
  steps: [
    { id: 'hook', actions: ['determiner', 'verb'] },
    { id: 'hook-result', actions: ['continue'] },
    { id: 'slots', actions: ['continue'] },
    { id: 'countable', actions: ['continue'] },
    { id: 'positions', actions: ['continue'] },
    { id: 'pronouns', actions: ['continue'] },
    { id: 'complete', actions: [] },
  ],
}

export const modifierPosition: Episode = {
  storageKey: 'jay-grammar-modifier-position-v1',
  steps: [
    // Keep the stored IDs for the main verb and its modifier after updating the example.
    { id: 'hook', actions: ['harassed', 'sitting', 'ambiguous'] },
    { id: 'hook-result', actions: ['continue'] },
    { id: 'manner', actions: ['continue'] },
    { id: 'frequency', actions: ['continue'] },
    { id: 'prepositions', actions: ['continue'] },
    { id: 'space', actions: ['continue'] },
    { id: 'complete', actions: [] },
  ],
}

export const comparativeRestore: Episode = {
  storageKey: 'jay-grammar-comparative-restore-v1',
  steps: [
    { id: 'hook', actions: ['object', 'form'] },
    { id: 'hook-result', actions: ['continue'] },
    { id: 'structure', actions: ['continue'] },
    { id: 'ellipsis', actions: ['continue'] },
    { id: 'pseudo', actions: ['continue'] },
    { id: 'symmetry', actions: ['continue'] },
    { id: 'drill', actions: ['continue'] },
    { id: 'complete', actions: [] },
  ],
}

export const tenseReference: Episode = {
  storageKey: 'jay-grammar-tense-reference-v1',
  steps: [
    { id: 'hook', actions: ['log', 'status'] },
    { id: 'evidence', actions: ['exact-time', 'today-count', 'show'] },
    { id: 'exchange', actions: ['mention-time', 'count-to-now', 'show'] },
    { id: 'reference', actions: ['noon', 'show'] },
    { id: 'reference-result', actions: ['continue'] },
    { id: 'future', actions: ['continue'] },
    { id: 'transfer', actions: ['past-perfect', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const participleRoles: Episode = {
  storageKey: 'jay-grammar-participle-roles-v1',
  steps: [
    { id: 'hook', actions: ['card', 'status'] },
    { id: 'evidence', actions: ['check', 'is-failing', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['completed', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const activePassiveVoice: Episode = {
  storageKey: 'jay-grammar-active-passive-voice-v1',
  steps: [
    { id: 'hook', actions: ['operator', 'bundle'] },
    { id: 'evidence', actions: ['active', 'passive', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['in-progress', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const modalVerbs: Episode = {
  storageKey: 'jay-grammar-modal-verbs-v1',
  steps: [
    { id: 'hook', actions: ['handbook', 'log'] },
    { id: 'evidence', actions: ['allowed', 'inference', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['permission', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const conditionalMood: Episode = {
  storageKey: 'jay-grammar-conditional-mood-v1',
  steps: [
    { id: 'hook', actions: ['before', 'after'] },
    { id: 'evidence', actions: ['open', 'counterfactual', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['mixed', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const gerundInfinitive: Episode = {
  storageKey: 'jay-grammar-gerund-infinitive-v1',
  steps: [
    { id: 'hook', actions: ['reminder', 'memory'] },
    { id: 'evidence', actions: ['to-restart', 'restarting', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['preposition', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const parallelCoordination: Episode = {
  storageKey: 'jay-grammar-parallel-coordination-v1',
  steps: [
    { id: 'hook', actions: ['list', 'review'] },
    { id: 'evidence', actions: ['checking', 'but', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['paired-verbs', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const subjectVerbAgreement: Episode = {
  storageKey: 'jay-grammar-subject-verb-agreement-v1',
  steps: [
    { id: 'hook', actions: ['list', 'duration'] },
    { id: 'evidence', actions: ['head', 'one-slot', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['singular', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const nounClauses: Episode = {
  storageKey: 'jay-grammar-noun-clauses-v1',
  steps: [
    { id: 'hook', actions: ['reason', 'confirmation'] },
    { id: 'evidence', actions: ['statement-order', 'whether', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['whether-to', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const adverbClauses: Episode = {
  storageKey: 'jay-grammar-adverb-clauses-v1',
  steps: [
    { id: 'hook', actions: ['schedule', 'question'] },
    { id: 'evidence', actions: ['time', 'content', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['because', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const relativeClauses: Episode = {
  storageKey: 'jay-grammar-relative-clauses-v1',
  steps: [
    { id: 'hook', actions: ['validation', 'review'] },
    { id: 'evidence', actions: ['subject-gap', 'object-gap', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['subset', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const inversion: Episode = {
  storageKey: 'jay-grammar-inversion-v1',
  steps: [
    { id: 'hook', actions: ['question', 'emphasis'] },
    { id: 'evidence', actions: ['question-order', 'main-clause', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['only-subject', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const clauseReduction: Episode = {
  storageKey: 'jay-grammar-clause-reduction-v1',
  steps: [
    { id: 'hook', actions: ['shared', 'separate'] },
    { id: 'evidence', actions: ['reduce', 'retain', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['stay-explicit', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const reducedRelatives: Episode = {
  storageKey: 'jay-grammar-reduced-relatives-v1',
  steps: [
    { id: 'hook', actions: ['files', 'workers'] },
    { id: 'evidence', actions: ['passive', 'active', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['resized', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const reducedNounClauses: Episode = {
  storageKey: 'jay-grammar-reduced-noun-clauses-v1',
  steps: [
    { id: 'hook', actions: ['same-person', 'other-person'] },
    { id: 'evidence', actions: ['perfect-ing', 'keep-kai', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['whether-to', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const reducedAdverbClauses: Episode = {
  storageKey: 'jay-grammar-reduced-adverb-clauses-v1',
  steps: [
    { id: 'hook', actions: ['reduce', 'repair'] },
    { id: 'evidence', actions: ['shared-subject', 'restore-subject', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['unless-restarted', 'show'] },
    { id: 'complete', actions: [] },
  ],
}

export const releaseRewrite: Episode = {
  storageKey: 'jay-grammar-release-rewrite-v1',
  steps: [
    { id: 'hook', actions: ['handoff', 'release'] },
    { id: 'evidence', actions: ['name-team', 'keep-scope', 'show'] },
    { id: 'result', actions: ['continue'] },
    { id: 'rule', actions: ['continue'] },
    { id: 'transfer', actions: ['continue'] },
    { id: 'complete', actions: [] },
  ],
}
