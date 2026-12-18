import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import { Scan, X } from 'lucide-react'
import { lessonMode } from '../event-loop/lessonMode'
import { Can } from '../vue/Can'
import { useDomEntry, type Selection } from './route'
import './live.css'

const Inspector = lazy(() => import('./Inspector'))

type Visit = { seed?: Selection; onVisit?: (selection: Selection) => void }

export function PassageTree(props: Visit & { root: HTMLElement }) {
  return <Suspense fallback={<small>正在读取这两段正文…</small>}>
    <Inspector source="article" {...props}/>
  </Suspense>
}

export function SodaTree({ source, seed, onVisit }: Visit & { source: 'tree' | 'click' }) {
  const mode = useContext(lessonMode)
  const [panel, show] = useState<'closed' | 'resume' | 'inspect'>(source === 'tree' || seed ? 'resume' : 'closed')
  const open = panel !== 'closed'
  const [root, set] = useState<HTMLElement | null>(null)
  const [failed, fail] = useState(false)
  const [enabled, enable] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const origin = useRef<number | null>(null)
  const [fallback, count] = useState(seed?.amount ?? 4)
  const [initial] = useState(seed?.amount ?? 4)
  const click = source === 'click'

  useEffect(() => {
    if (mode === 'interactive' && new URLSearchParams(window.location.search).get('mode') !== 'read') enable(true)
    if (mode === 'read' && click) {
      show('closed')
      origin.current = null
    }
  }, [mode, click])

  useEffect(() => {
    if (!enabled) return
    let alive = true
    let unmount: (() => void) | undefined
    void import('./quantity').then(({ mountQuantity }) => {
      const target = host.current
      if (!alive || !target) return
      unmount = mountQuantity(target, initial)
      set(target.querySelector<HTMLElement>('.dt-row'))
    }).catch(() => { if (alive) fail(true) })
    return () => { alive = false; unmount?.() }
  }, [initial, enabled])

  function close() {
    show('closed')
    trigger.current?.focus({ preventScroll: true })
    if (origin.current !== null) window.scrollTo({ top: origin.current, behavior: 'instant' })
    origin.current = null
  }

  return <div className="dt-live" onKeyDown={event => {
    if (click && open && event.key === 'Escape' && !event.defaultPrevented) close()
  }}>
    <div className="dt-shop">
      <Can/>
      <div className="dt-host" ref={host} hidden={!root || failed}/>
      {(!root || failed) && <div className="dt-row" ref={failed ? set : undefined}>
        <span>阿橘汽水 × <b>{fallback}</b></span>
        <button disabled={!failed} onClick={() => count(fallback === 99 ? 4 : fallback + 1)}>
          {fallback === 99 ? '回到 4 罐' : '再加一罐'}
        </button>
      </div>}
      {click && <button className="dt-trigger" ref={trigger} aria-expanded={open} onClick={() => {
        if (open) close()
        else { origin.current = window.scrollY; show('inspect') }
      }}>
        {open ? <><X size={15}/>收起观察</> : <><Scan size={16}/>拆开这个数字</>}
      </button>}
    </div>
    {failed && <small>Vue 未加载，正在观察本站的备用计数器。</small>}
    {open && root && mode === 'interactive' && <Suspense fallback={<small>正在展开商品行…</small>}>
      <Inspector root={root} source={source} seed={panel === 'resume' ? seed : undefined} onVisit={onVisit}/>
    </Suspense>}
  </div>
}

export function NumberTree() {
  const entry = useDomEntry()
  const seed = entry === 'article' ? undefined : entry
  return <SodaTree source="click" seed={seed} key={seed ? [seed.amount, seed.mode, seed.step].join('-') : 'closed'}/>
}
