let engine: Promise<typeof import('mermaid').default> | undefined

export function loadMermaid() {
  engine ??= import('mermaid').then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'dark', flowchart: { htmlLabels: false } })
    return mermaid
  }).catch((error: unknown) => {
    engine = undefined
    throw error
  })
  return engine
}
