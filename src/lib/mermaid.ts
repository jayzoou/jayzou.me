let engine: Promise<typeof import('mermaid').default> | undefined
let queue: Promise<void> = Promise.resolve()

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

// mermaid 渲染共用临时测量节点，并行 run 会互相串图或产出空 SVG，必须排队。
export function runMermaid(nodes: HTMLElement[]) {
  const task = queue.then(async () => {
    const mermaid = await loadMermaid()
    await mermaid.run({ nodes })
  })
  queue = task.catch(() => {})
  return task
}
