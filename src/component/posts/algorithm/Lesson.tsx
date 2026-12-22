import { Pause, Play, RotateCcw } from 'lucide-react'
import { useContext, type ReactNode } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import type { usePlayer } from './usePlayer'
import './experiments.css'

export function Player({ player, next = '下一步' }: { player: ReturnType<typeof usePlayer>; next?: string }) {
  const { playing, done, index, last, go, toggle } = player
  return <div className="ax-player" role="group" aria-label="实验回放">
    <div className="al-actions">
      <button disabled={!index} onClick={() => go(index-1)}>上一步</button>
      <button className="al-primary" onClick={() => go(done ? 0 : index+1)}>{done ? '再来一次' : next}</button>
      <button onClick={toggle}>{playing ? <Pause size={14}/> : <Play size={14}/>}{playing ? '暂停' : done ? '重播' : '自动'}</button>
      <button title="重置" aria-label="重置" onClick={() => go(0)}><RotateCcw size={16}/></button>
    </div>
    <div className="ax-track" role="progressbar" aria-label="实验进度" aria-valuemin={0} aria-valuemax={last} aria-valuenow={index}
      aria-valuetext={index ? `第 ${index} 步，共 ${last} 步` : `起点，共 ${last} 步`}>
      <div style={{width: (last ? index/last*100 : 0)+'%'}}/>
    </div>
  </div>
}

export function Source({ line, children, intro }: { line?: number; children: ReactNode; intro?: string }) {
  const reading = useContext(lessonMode) === 'read'
  const example = intro && <p>{intro}</p>
  if (reading) return <>{example}{children}</>
  return <>
    <details className="ax-code" data-line={line}>
      <summary>看代码</summary>
      {children}
    </details>
    {example}
  </>
}

export function Takeaway({ items }: { items: [string, string][] }) {
  return <dl className="ax-recap">{items.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}
