import { Link } from 'react-router-dom'
import { toolPath, toolRelations, type ToolRelation } from '../../content/toolRelations'
import { tools } from '../../content/uses.generated.json'
import styles from './RelatedTools.module.css'

type Reference = { kind: keyof ToolRelation; id: string }

export default function RelatedTools({ kind, id }: Reference) {
  const links = tools.filter(tool => toolRelations[tool.id]?.[kind] === id)
    .map(tool => <Link key={tool.id} to={toolPath(tool.id)}>{tool.name}</Link>)
  if (!links.length) return null
  return <div className={styles.tools} data-related-tools="" data-knowledge-exclude="">
    <span>相关工具</span>{links}
  </div>
}
