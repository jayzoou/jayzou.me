import { useState, type ReactNode } from 'react'
import { Lab, Pick } from './Kit'
import { Player, Source } from './Lesson'
import { makeList } from './linkModel'
import { usePlayer } from './usePlayer'
import './order.css'

const keys = ['A','B','C','D'] as const
type Action = { key: string; read: boolean }

function run(actions: Action[], recent: boolean) {
  const list = makeList()
  let evicted = ''
  let result = '空'
  for (const { key, read } of actions) {
    const found = list.nodes.has(key)
    if (read) {
      result = found ? '命中' : '未命中'
      if (found && recent) list.append(key)
    } else if (found) {
      result = '更新 '+key
      if (recent) list.append(key)
    } else {
      if (list.nodes.size === 3) {
        evicted = list.oldest()
        list.remove(evicted)
      }
      result = '存入 '+key
      list.append(key)
    }
  }
  return { order: list.order(), evicted, result }
}

function Shelf({ recent, state, active }: { recent: boolean; state: ReturnType<typeof run>; active?: string }) {
  const title = recent ? 'LRU · 按最近使用' : 'FIFO · 按进入顺序'
  return <div className="ao-shelf" data-recent={recent} role="group" aria-label={title}>
    <div>{title}<span>{state.evicted && '已淘汰 '+state.evicted}</span></div>
    <div className="ao-row">
      <div role="img" aria-label={state.order.join('、')}>
        {state.order.map((id,i) => <b key={id} data-lit={id===active} style={{left:i*100/3+'%'}}>{id}</b>)}
      </div>
      <strong>{active ? state.result : state.order.length ? '已存满' : '空'}</strong>
    </div>
  </div>
}

const seed = keys.slice(0,3).map(key => ({ key, read: false }))
const presets = ['先读 A', '先读 B', '先读 C', '自由操作'] as const

export default function LruCache({ children }: { children: ReactNode }) {
  const [preset, choose] = useState<typeof presets[number]>('先读 A')
  const [custom, set] = useState<Action[]>([])
  const player = usePlayer(3)
  const free = preset === '自由操作'
  const target = preset.slice(-1)
  const script = [{key:target, read:true}, {key:'D', read:false}, {key:target, read:true}]
  const actions = free ? custom : [...seed, ...script.slice(0,player.index)]
  const fifo = run(actions, false)
  const lru = run(actions, true)
  const last = actions.at(-1)
  const active = free || player.index ? last?.key : undefined
  const note = [
    '两边都存了 A、B、C，最左边的会先离开。',
    target==='C' ? 'C 已经在最右边。这次两边顺序相同。' : '只有 LRU 把 '+target+' 移到了最右边。',
    fifo.evicted === lru.evicted ? '两边最旧的都是 A，都淘汰 A。' : '同样存 D，先来的 A 和最久没用的 B 分别离开。',
    fifo.result === lru.result ? '两边都能读到 '+target+'。换成读 A 再试试。' : '刚用过的 A，只有 LRU 还留着。'
  ]
  return <>
    <Lab title="LRU 缓存">
      <div className="ao-shelves">
        <Shelf recent={false} state={fifo} active={active}/>
        <Shelf recent state={lru} active={active}/>
      </div>
      {free ? <>
        <div className="ax-status" role="status">{last ? (last.read ? '读 ' : '存 ')+last.key+'，FIFO '+fifo.result+'，LRU '+lru.result : '空缓存，最多放三件。试试先存 A、B、C。'}</div>
        {[false,true].map(read => <div className="al-actions ao-free" key={String(read)}>
          {keys.map(key => <button key={key} onClick={() => set([...custom, {key,read}])}>{read ? '读 ' : '存 '}{key}</button>)}
        </div>)}
        <div className="al-actions">
          <button disabled={!custom.length} onClick={() => set(custom.slice(0,-1))}>上一步</button>
          <button onClick={() => set([])}>重置</button>
        </div>
      </> : <>
        <div role="status" className="ax-status">{note[player.index]}</div>
        <Player player={player} next={['读 '+target,'存 D','再读 '+target][player.index]}/>
        <div className="ao-steps">{['存满','读 '+target,'存 D','再读 '+target].map((name,i) =>
          <button key={name} aria-label={'跳到'+name} aria-pressed={player.index===i} onClick={() => player.go(i)}>{name}</button>)}</div>
      </>}
      <div className="ao-preset">
        <div className="al-note">换个场景</div>
        <Pick label="先访问谁" options={presets} value={preset} change={value => {
          player.go(0)
          choose(value)
          set([])
        }}/>
      </div>
    </Lab>
    <Source line={!active ? 1 : last?.read ? lru.result==='命中' ? 4 : 3 : 9}>{children}</Source>
  </>
}
