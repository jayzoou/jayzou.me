import { useTrial } from './useTrial'
import { useState } from 'react'
import { ChevronDown, Globe, Maximize2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { skillCurve } from '../../lib/skillCurve'
import { skillTopics } from '../../content/skills'
import { featuredProjects } from '../../content/projects'
import { toolPath, toolRelations } from '../../content/toolRelations'
import { tools } from '../../content/uses.generated.json'
import ToolLinks from '../uses/ToolLinks'
import screenshot from '../../../pages/projects/assets/webprobe-release-center.webp'
import MediaPreview from '../MediaPreview'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import c from './Details.module.css'

const tool = tools.find(t => t.id === 'google-chrome')
const relation = toolRelations['google-chrome']
const project = featuredProjects.find(p => p.id === relation?.project)
const skills = skillTopics.frontend.filter(t => ['javascript', 'css', relation?.skill].includes(t.id))

export default function Connections(props: ExampleProps) {
  const { topic, choose } = props
  const [bend, setBend] = useTrial('bend', 65)
  const [links, reveal] = useTrial('links', false)
  const [trigger, open] = useState<HTMLButtonElement>()
  const paths = skills.map((skill, i) => {
    const end = { x: 233, y: 22 + i * 47 }
    return { skill, end, ...skillCurve({ x: 94, y: 69 }, end, false, bend / 100, bend / 100) }
  })
  return <Scene {...props} hint="调弯曲程度，展开工具或放大截图"
    seed={{ kind: 'feature', feature: 'skill-connections', version: 1, compare: false,
      values: { first: bend, second: bend, axis: 'horizontal', guides: true } }}
    controls={topic.id === 'curves'
      ? <button type="button" className={s.action} onClick={() => setBend(bend ? 0 : 65)}>{bend ? '变成直线' : '恢复曲线'}</button>
      : topic.id === 'uses' ? <Link className={s.action} to={toolPath('google-chrome')}>去「在用」看关联 →</Link>
      : <Link className={s.action} to="/projects/#project-webprobe">查看完整项目 →</Link>}>
    <div className={s.mast}><strong>技能图谱</strong><span>前端 / 浏览器</span></div>
    <div className={c.body}>
      <div className={c.graph} data-pin="curves" data-selected={topic.id === 'curves'}>
        <svg viewBox="0 0 340 138" aria-label="前端技能分支" role="img">
          {paths.map(({ skill, end, path, a, b }) => <g key={skill.id} data-active={skill.id === relation?.skill}>
            <path d={path} stroke="currentColor" fill="none" strokeWidth="1.8"/>
            {skill.id === relation?.skill && topic.id === 'curves' && <>
              <path d={'M94 69 H' + a.x + ' M' + end.x + ' ' + end.y + ' H' + b.x} stroke="currentColor" strokeDasharray="3 4"/>
              {[a,b].map((point,i) => <circle key={i} cx={point.x} cy={point.y} r="3" fill="currentColor"/>)}
            </>}
            <rect x={end.x} y={end.y - 17} width="104" height="34" rx="9"/>
            <text x="285" y={end.y + 5}>{skill.label}</text>
          </g>)}
          <rect x="3" y="49" width="91" height="40" rx="11"/><text x="48" y="74">前端</text>
        </svg>
        <label>弯曲程度<input type="range" min="0" max="100" value={bend} aria-label="连线弯曲程度"
          onFocus={() => choose('curves')} onChange={e => { choose('curves'); setBend(e.target.valueAsNumber) }}/><output>{bend}%</output></label>
      </div>
      <button className={c.line} {...pin('uses', props)} aria-expanded={links}
        onClick={() => { choose('uses'); reveal(!links) }}><Globe size={17}/>{tool?.name}<small>相关内容</small><ChevronDown size={16}/></button>
      {links && <div className={c.links}><ToolLinks id="google-chrome"/></div>}
      <button className={c.project} {...pin('projects', props)} onClick={e => { choose('projects'); open(e.currentTarget) }}>
        <img src={screenshot} width="1120" height="766" alt="WebProbe 发布中心"/>
        <span><strong>{project?.title}</strong>{project?.description}<small><Maximize2 size={14}/>放大截图</small></span>
      </button>
      {trigger && <MediaPreview src={screenshot} label="WebProbe 发布中心截图" trigger={trigger} onClose={() => open(undefined)}/>}
    </div>
  </Scene>
}
