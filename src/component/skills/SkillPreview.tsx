import { Link } from 'react-router-dom'
import { skillDirections } from '../../content/skillDirections'
import { skillsPath } from '../../lib/pageRoutes'
import styles from './SkillPreview.module.css'

export default function SkillPreview() {
  return <nav className={styles.preview} aria-label="技能图谱预览">
    <div className={styles.map}>
      <svg className={styles.lines} viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M200 50 C150 50 150 25 64 25" pathLength="1" />
        <path d="M200 50 C250 50 250 25 336 25" pathLength="1" />
        <path d="M200 50 C150 50 150 75 64 75" pathLength="1" />
        <path d="M200 50 C250 50 250 75 336 75" pathLength="1" />
      </svg>
      <Link className={styles.center} to={skillsPath} aria-label="查看完整技能图谱">
        <span>技能图谱</span><span aria-hidden="true">→</span>
      </Link>
      {skillDirections.map(direction => <Link key={direction.id} className={styles.direction}
        data-direction={direction.id} to={`${skillsPath}?skill=${direction.id}`}>
        {direction.label}<span aria-hidden="true">→</span>
      </Link>)}
    </div>
  </nav>
}
