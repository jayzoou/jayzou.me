export type Experiment = {
  k: number
  grouped: boolean
  omit: boolean
  zero: boolean
  wrong: boolean
}

export const defaults: Experiment = { k: 5, grouped: false, omit: false, zero: false, wrong: false }
export const question = '图书馆周日几点关门？'

// Fictional, pre-ranked paragraphs. These transformations never contact a model.
export function replay({ k, grouped, omit, zero, wrong }: Experiment) {
  const hours = ['周日 9:00–17:00', '周六 9:00–19:00'].slice(omit ? 1 : 0)
  const paragraphs = [...(grouped ? [hours.join('，')] : hours), '借书证凭身份证办理', '每人最多借 5 本', '可自助还书']
  const hits = paragraphs.slice(0, k).map((content, index) => ({ n: zero ? index : index + 1, content }))
  const evidence = hits.map(({ n, content }) => ({ n, text: content }))
  // Keep the original answer fixed to isolate a bad reference from a bad claim.
  const cited = hits.find(hit => hit.n === 1)
  const time = wrong ? '19:00' : '17:00'
  const covered = hits.some(hit => hit.content.includes('周日 9:00–17:00'))
  const supported = !!cited?.content.includes('周日 9:00–' + time)
  const answer = '周日 ' + time + ' 闭馆 [1]'
  return { paragraphs, hits, evidence, cited, covered, supported, answer }
}

export function payload(field: string, values: Experiment) {
  const result = replay(values)
  const fields: Record<string, unknown> = {
    form: { file: '图书馆指南.md' }, file: '图书馆指南.md',
    sections: { headingPath: ['开放时间'], text: result.paragraphs[0] },
    chunks: { texts: result.paragraphs }, embeddings: [result.paragraphs.length, 1024],
    embedding: 'chunks.embedding · vector(1024)', done: { stage: 'done', total: result.paragraphs.length },
    question: { question }, texts: { texts: [question] }, vector: 'embeddings[0] · 1024 维',
    where: { model: 'bge-m3', k: values.k }, hit: result.hits, prompt: { question, evidence: result.evidence },
    delta: { type: 'text-delta', delta: '周日' }, message: { text: result.answer, sources: result.hits },
    sources: result.hits, evidence: { covered: result.covered }, citations: { citations: [1], valid: !!result.cited },
    verdict: { supported: result.supported }, status: { finishReason: 'length', status: 'truncated' },
  }
  return JSON.stringify(fields[field] ?? result.answer, null, 2)
}
