import { useState } from 'react'

type Node = { id: string; children?: Node[] }
const tree: Node = {
  id: 'page',
  children: [
    { id: 'header', children: [{ id: 'logo' }, { id: 'nav' }] },
    { id: 'main', children: [{ id: 'article' }] },
  ],
}

function Walker({ bfs }: { bfs: boolean }) {
  const [visited, setVisited] = useState<string[]>([])
  const [frontier, setFrontier] = useState<Node[]>([tree])

  const step = () => {
    if (!frontier.length) return
    const node = bfs ? frontier[0] : frontier[frontier.length - 1]
    const rest = bfs ? frontier.slice(1) : frontier.slice(0, -1)
    const kids = node.children ?? []
    setVisited([...visited, node.id])
    setFrontier(bfs ? [...rest, ...kids] : [...rest, ...[...kids].reverse()])
  }

  return <>
    <div className="lesson-controls">
      <button type="button" onClick={step} disabled={!frontier.length}>走一步</button>
    </div>
    <dl>
      <div className="lesson-experiment-primary"><dt>已访问</dt><dd>{visited.join(' → ') || '—'}</dd></div>
      <div><dt>{bfs ? '队列内' : '栈内'}</dt><dd>{frontier.map(n => n.id).join('、') || '空'}</dd></div>
    </dl>
  </>
}

export default function TreeWalk({ stage }: { stage: 'initial' | 'challenge' | 'compare' }) {
  return <section className="lesson-panel lesson-experiment" aria-label="DOM 遍历">
    <p>组件树：page 下有 header 和 main，header 下有 logo 和 nav，main 下有 article。一步步走，看访问顺序。</p>
    {stage === 'compare' ? <div className="lesson-trace">
      <div role="group" aria-label="深度优先">
        <strong>深度优先：一条路走到底</strong>
        <Walker bfs={false} />
      </div>
      <div role="group" aria-label="广度优先">
        <strong>广度优先：一层走完再下一层</strong>
        <Walker bfs />
      </div>
    </div> : <Walker bfs={stage === 'challenge'} />}
  </section>
}