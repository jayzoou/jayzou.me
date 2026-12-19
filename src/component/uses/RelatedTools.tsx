import { Link } from 'react-router-dom'
import type { Project } from '../../content/projects'
import { toolPath, toolRelations, type ToolRelation } from '../../content/toolRelations'
import { tools } from '../../content/uses.generated.json'
import styles from './RelatedTools.module.css'

type Reference = { kind: keyof ToolRelation; id: string }

function relatedLinks({ kind, id }: Reference) {
  return tools.filter(tool => toolRelations[tool.id]?.[kind] === id)
    .map(tool => <Link key={tool.id} to={toolPath(tool.id)}>{tool.name}</Link>)
}

export function FeaturedDescription({ project }: { project: Project }) {
  const links = relatedLinks({ kind: 'project', id: project.id })
  if (!links.length) return <p>{project.description}</p>
  return <details className={styles.more}>
    <summary>
      <span>{project.description}</span>
      <span className={styles.toggle}><span className="sr-only">{project.title} 相关</span>工具</span>
    </summary>
    <div className={styles.tools}>{links}</div>
  </details>
}

export default function RelatedTools(reference: Reference) {
  const links = relatedLinks(reference)
  if (!links.length) return null
  return <div className={styles.tools} data-knowledge-exclude="">
    <span>相关工具</span>{links}
  </div>
}
