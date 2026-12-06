import { useEffect, useId, useRef } from 'react'
import type { Insight } from '../../../shared/ai/contracts'
import { useMermaid } from '../../lib/useMermaid'

const Mindmap = ({ nodes }: { nodes: Insight['nodes'] }) => {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId().replace(/\W/g, '')
  const validIds = new Set(nodes.map(node => node.id))
  const valid = validIds.size === nodes.length && nodes.filter(node => !node.parentId).length === 1 && nodes.every(node => node.parentId === null || (validIds.has(node.parentId) && node.parentId !== node.id))
  const lines = nodes.map(node => `${node.id}["${node.label.replace(/[<>"\\\r\n]/g, ' ')}"]`)
  for (const node of nodes) if (node.parentId) lines.push(`${node.parentId} --> ${node.id}`)
  const source = 'flowchart TD\n' + lines.join('\n')
  const status = useMermaid(ref, source, valid)
  useEffect(() => {
    if (status !== 'ready') return
    const diagram = ref.current?.querySelector('svg')
    const width = diagram?.viewBox.baseVal.width
    if (diagram && width) {
      diagram.style.width = `${Math.ceil(width)}px`
      diagram.style.maxWidth = 'none'
    }
  }, [status])
  if (!valid || status === 'failed') return <p role="status">脑图暂时无法显示，请参考上方要点。</p>
  return <div key={source} className="ai-mindmap" role="region" aria-label="文章章节脑图" tabIndex={0} ref={ref} id={`mindmap-${id}`}>{source}</div>
}

export default Mindmap