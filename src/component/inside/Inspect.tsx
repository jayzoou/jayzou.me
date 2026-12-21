import { useTrial } from './useTrial'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRightLeft, Code2, Link2 } from 'lucide-react'
import CatFace from '../CatFace'
import { catFrame } from '../../../shared/explore/facts'
import { catDefaults } from '../../lib/catMotion'
import source from '../../lib/catMotion.ts?raw'
import { shareUrl } from '../../lib/explore/share'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import x from './Examples.module.css'

const spot = { x: 140, y: -32 }
const settings = (rotation: number) => ({ ...catDefaults, rotation, direction: 'toward', guides: true })
const rotationCode = source.split('\n').find(line => line.includes('rotDeg:'))?.trim()
function Face({ rotation }: { rotation: number }) {
  const { pose } = catFrame(spot, false, settings(rotation))
  return <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden style={{ transform: 'rotate(' + pose.rotDeg + 'deg)' }}>
    <CatFace pose={pose}/>
  </svg>
}

export default function Inspect(props: ExampleProps) {
  const { topic, choose } = props
  const [article, turn] = useTrial('article', false)
  const [rotation, rotate] = useTrial('rotation', catDefaults.rotation)
  const [selected, select] = useTrial('selected', 0)
  const [raw, reveal] = useTrial('raw', false)
  const [host, mount] = useState<HTMLDivElement | null>(null)
  const [url, link] = useState('')
  const targets = article ? ['页头头像', '文末助手'] : ['页头头像', '问阿橘']
  const seed = { kind: 'feature', feature: 'interactive-cat', version: 1,
    values: settings(rotation), compare: false, spot } as const
  function share() {
    choose('share')
    link(shareUrl(seed, new URL(window.location.href)))
  }
  return <Scene {...props} seed={seed} hint="选一个编号，调调阿橘的转头幅度" controls={topic.id === 'replica'
    ? <button type="button" className={s.action} onClick={() => { rotate(24); link('') }}>试试转到 24°</button> : null}>
    <div className={s.mast}><strong>拆开看看</strong>
      <button className={x.save} {...pin('portal', props)} onClick={() => { choose('portal'); turn(!article) }}>
        <ArrowRightLeft size={15}/>{article ? '切到首页' : '切到文章'}
      </button>
    </div>
    <div className={x.body}>
      <div className={x.targets} data-pin="targets" data-selected={topic.id === 'targets'}>
        <span>{article ? '文章' : '首页'}</span>
        {targets.map((name, i) => <button key={i} type="button" aria-pressed={selected === i}
          onClick={() => { choose('targets'); select(i) }}><b>0{i+1}</b>{name}</button>)}
      </div>
      <div className={x.panel} data-pin="replica" data-selected={topic.id === 'replica'} ref={mount}/>
      {host && createPortal(<>
        <div className={x.faces}>
          <span><Face rotation={catDefaults.rotation}/>{targets[selected]} · 原样</span>
          <span><Face rotation={rotation}/>实验副本</span>
        </div>
        <label className={x.slider}>转头幅度
          <input type="range" min="0" max="30" value={rotation} aria-label="转头幅度" onFocus={() => choose('replica')}
            onChange={e => { rotate(e.target.valueAsNumber); link(''); choose('replica') }}/>
          <output>{rotation}°</output>
        </label>
      </>, host)}
      <button className={x.strip} {...pin('raw', props)} aria-expanded={raw} onClick={() => { choose('raw'); reveal(!raw) }}>
        <Code2 size={17}/>catMotion.ts <small>{raw ? '收起' : '查看源码'}</small>
      </button>
      {raw && <code className={x.snippet}>{rotationCode}</code>}
      <button className={x.strip} {...pin('share', props)} onClick={share}><Link2 size={17}/>生成实验链接<small>{rotation}°</small></button>
      {url && <a className={x.open} href={url}>在首页复现 {rotation}° 的实验 →</a>}
    </div>
  </Scene>
}
