import { useContext, useState } from 'react'
import { ExploreActive } from '../../lib/explore/entry'
import SkillPreview from './SkillPreview'

export default function HomeSkills() {
  const exploring = useContext(ExploreActive)
  const [expanded, setExpanded] = useState(false)
  const open = expanded || exploring
  return <div className="home-skills" data-expanded={open}>
    <button type="button" aria-expanded={open} aria-controls="home-graph" disabled={exploring}
      onClick={() => setExpanded(!expanded)}>{open ? '收起技能图谱' : '展开技能图谱'}</button>
    <div id="home-graph" hidden={!open}>{open && <SkillPreview />}</div>
  </div>
}
