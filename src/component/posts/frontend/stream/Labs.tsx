import { useContext, useEffect, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab } from '../Lab'
import s from './Labs.module.css'

function Experiments({ paused }: { paused: boolean }) {
  const [panel, setPanel] = useState<typeof import('./Bench')>()
  const [stage, setStage] = useState<'idle' | 'loading' | 'error'>('idle')
  useEffect(() => {
    if (stage !== 'loading') return
    let live = true
    void import('./Bench').then(module => { if (live) setPanel(module) }, () => { if (live) setStage('error') })
    return () => { live = false }
  }, [stage])
  return <div className={s.panel}>
    {panel ? <panel.Bench paused={paused} /> : stage === 'error'
      ? <div role="alert">排版组件加载失败，请检查网络后重新打开文章。</div>
      : <div className="br-row">
        <button className="br-action" disabled={stage === 'loading'} onClick={() => setStage('loading')}>
          {stage === 'loading' ? '正在载入…' : '载入实验'}
        </button>
      </div>}
  </div>
}

export function StreamLab({ paused = false }: { paused?: boolean }) {
  if (useContext(lessonMode) === 'read') return null
  return <Lab title={paused ? '回复停住了，输入还会带动它吗' : '同一份回复，三种更新节奏'} kind="本机排版 · 固定文本">
    <Experiments paused={paused} />
  </Lab>
}
