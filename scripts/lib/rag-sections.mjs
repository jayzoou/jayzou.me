import { isDeepStrictEqual } from 'node:util'
import { paths, revision } from '../../shared/ai/rag.ts'

export function ragSections() {
  return paths.flatMap(path => path.nodes.map(node => {
    if (!node.steps[node.initial]) throw new Error('Invalid RAG initial step: ' + node.id)
    return {
      anchor: node.anchor, heading: node.label + ' · ' + node.name,
      text: [node.plain, node.technical, node.id === 'schema' && node.example, node.tip.question, node.tip.answer].filter(Boolean).join('\n'),
      target: { node: node.id, view: path.id, step: node.initial, revision },
    }
  }))
}

export function checkRagSections(sections) {
  const actual = sections.filter(section => section.target || section.anchor.startsWith('rag-'))
  if (!isDeepStrictEqual(actual, ragSections())) throw new Error('Missing or stale RAG lesson destinations')
}
