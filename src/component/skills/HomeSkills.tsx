import { useContext, useState } from 'react'
import { ExploreActive } from '../../lib/explore/entry'
import SkillPreview from './SkillPreview'

export default function HomeSkills() {
  const exploring = useContext(ExploreActive)
  const [expanded, setExpanded] = useState(false)
  return <div className="home-skills" data-expanded={expanded || exploring}>
    <button type="button" aria-expanded={expanded || exploring} aria-controls="home-graph" disabled={exploring}
      onClick={() => setExpanded(!expanded)}>{expanded || exploring ? '收起技能图谱' : '展开技能图谱'}</button>
    <div id="home-graph"><SkillPreview /></div>
  </div>
}
