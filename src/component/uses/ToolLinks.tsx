import { ArrowRight, BookOpen, FolderGit2, Network } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getArticle } from '../../content/catalog'
import { featuredProjects, projectGroups } from '../../content/projects'
import { getSkillSelection } from '../../content/skills'
import { toolRelations } from '../../content/toolRelations'
import { skillsPath } from '../../lib/pageRoutes'
import styles from './Uses.module.css'

const projects = [...featuredProjects, ...projectGroups.flatMap(group => group.projects)]

export default function ToolLinks({ id }: { id: string }) {
  const relation = toolRelations[id]
  if (!relation) return null
  const skill = relation.skill && getSkillSelection(relation.skill).topic
  const project = relation.project && projects.find(item => item.id === relation.project)
  const article = relation.article && getArticle(relation.article)
  if ((relation.skill && !skill) || (relation.project && !project) || (relation.article && !article)) {
    throw Error('在用工具关联的内容不存在：' + id)
  }
  const published = article && article.status === 'published' ? article : undefined
  if (!skill && !project && !published) return null

  return <div className={styles.related}>
    {skill && <Link to={skillsPath + '?skill=' + skill.id}>
      <span><Network size={15} aria-hidden />相关技能</span>
      <strong>{skill.label}</strong><ArrowRight size={15} aria-hidden />
    </Link>}
    {project && <Link to={'/projects/#project-' + project.id}>
      <span><FolderGit2 size={15} aria-hidden />相关项目</span>
      <strong>{project.title}</strong><ArrowRight size={15} aria-hidden />
    </Link>}
    {published && <Link to={published.path + '/'}>
      <span><BookOpen size={15} aria-hidden />相关文章</span>
      <strong>{published.title}</strong><ArrowRight size={15} aria-hidden />
    </Link>}
  </div>
}
