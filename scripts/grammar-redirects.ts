import { getCategory } from '../src/content/catalog.ts'

// Group retired slugs by destination. Only the new article belongs in the catalog.
const target = getCategory('english/grammar').path + '/'
export const grammarRedirects = new Map<string, string>()

function redirectSeries(folder: string, chapters: Record<number, string>) {
  const base = '/posts/english/' + folder
  if (base + '/' !== target) grammarRedirects.set(base, target)
  grammarRedirects.set(base + '/introduction', target)
  for (const [chapter, slugs] of Object.entries(chapters)) {
    for (const slug of slugs.split(' ')) grammarRedirects.set(base + '/' + slug, target + '#heading-' + chapter)
  }
}

redirectSeries('grammar', {
  1: 'element basic-sentence-patterns',
  2: 'part-of-speech noun-phrase adjective adverb',
  3: 'noun-clause adj-clause adv-clause',
  5: 'tenses',
})
redirectSeries('grammar-essence', {
  1: 'simple-sentence',
  2: 'words-and-modifiers',
  3: 'three-clauses',
  4: 'clause-reduction',
})
redirectSeries('grammar-theater', {
  1: 'five-patterns be-empty-verb subject-verb-agreement',
  2: 'noun-phrase-slots modifier-position comparative-restore',
  3: 'noun-clauses adverb-clauses relative-clauses parallel-coordination inversion',
  4: 'clause-reduction reduced-relatives reduced-noun-clauses reduced-adverb-clauses participle-roles gerund-infinitive',
  5: 'tense-reference modal-verbs conditional-mood',
  6: 'active-passive-voice',
  7: 'release-rewrite',
})
