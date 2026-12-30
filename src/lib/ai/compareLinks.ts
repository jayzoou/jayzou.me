import type { CompareCard, CompareProof } from '../../../shared/ai/contracts'
import { getArticle } from '../../content/catalog'
import type { useReadingIndex } from './readingIndex'

type Index = ReturnType<typeof useReadingIndex>

export function destination({ location }: CompareProof) {
  return location === 'bm25' ? '/inside/?item=bm25' : location.path + '#' + location.anchor
}

export function verified(card: CompareCard, index: Index) {
  return index?.version === card.version && card.groups.every(group =>
    (!group.selected || group.choices.some(c => c.id === group.selected)) &&
    group.choices.every(({ location: ref }) => ref === 'bm25' ||
      (ref.version === card.version && getArticle(ref.path)?.status === 'published' && index.anchors[ref.path]?.includes(ref.anchor))))
}

export function compareLinks(card: CompareCard, index: Index) {
  if (!verified(card, index)) return []
  return card.groups.flatMap(group => {
    const choice = group.choices.find(c => c.id === group.selected)
    return choice ? [{ to: destination(choice), heading: group.label }] : []
  })
}
