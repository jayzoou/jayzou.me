import { useEffect, useRef, useState } from 'react'
import { Lab } from './Controls'

const names = { Keys: '商品备注与 key', Batch: '批量更新与 nextTick', Cart: '购物车组件' }

export function Live({ demo }: { demo: keyof typeof names }) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let dispose: (() => void) | undefined
    import('./mountExperiments').then(({ mount }) => {
      if (active && host.current) dispose = mount(host.current, demo)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; dispose?.() }
  }, [demo])
  return <Lab title={names[demo]} className={'vl-live vl-' + demo}>
    <small>Vue 3 · 实际运行</small>
    <div ref={host} hidden={failed} />
    {failed && <div role="alert">实验未加载，请刷新页面重试。下方仍可阅读原理。</div>}
  </Lab>
}
