import { useState, type ReactNode } from 'react'
import { Lab } from './Kit'
import { Source } from './Lesson'
import { makeList } from './linkModel'

const letters = ['A','B','C']

export default function Links({ children }: { children: ReactNode }) {
  const [keys, set] = useState(letters)
  const [note, explain] = useState('先摘下 B，看看 A 和 C 怎么接上。')
  const [line, focus] = useState(1)
  const list = makeList()
  keys.forEach(list.append)

  function move(key: string) {
    const removed = list.remove(key)
    if (removed) {
      explain((removed.prev.key || '旧端')+' 和 '+(removed.next.key || '新端')+' 直接相连。'+key+' 暂时离开。')
      focus(2)
    } else {
      explain(key+' 接在 '+(keys.at(-1) || '旧端')+' 后面，成为最新的一件。')
      list.append(key)
      focus(9)
    }
    set(list.order())
  }
  return <>
    <Lab title="移动节点">
      <div className="ao-chain" role="status">{['旧端',...keys,'新端'].map((key,i) =>
        <span key={key}>{i>0 && ' ↔ '}<b>{key}</b></span>)}</div>
      <div className="ax-status">{note}</div>
      <div className="al-actions ao-free">
        {letters.map(key => <button key={key} onClick={() => move(key)}>
          {keys.includes(key) ? '摘下' : '接到末尾'} {key}
        </button>)}
      </div>
      <button className="ax-swap" onClick={() => {set(letters); explain('先摘下 B，看看 A 和 C 怎么接上。'); focus(1)}}>重置</button>
    </Lab>
    <Source line={line}>{children}</Source>
  </>
}
