import { useEffect, useRef, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import ui from './ArticleJourney.module.css'

const label = '点亮标题'

// The same two elements, initially plain DOM, then owned by this isolated root.
// The production HTML sample is always displayed as text, never executed.
function InteractiveTitle({ title, ready, restore, notify }: {
  title: string; ready: () => void; restore: boolean; notify: (lit: boolean) => void
}) {
  const [lit, light] = useState(false)
  useEffect(ready, [ready])
  useEffect(() => { if (restore) light(true) }, [restore])
  return <>
    <strong data-lit={lit}>{title}</strong>
    <button type="button" aria-pressed={lit} onClick={() => {
      light(!lit)
      notify(!lit)
    }}>{lit ? '恢复标题' : label}</button>
  </>
}

function createSample(title: string) {
  const box = document.createElement('div')
  const heading = document.createElement('strong')
  heading.dataset.lit = 'false'
  heading.textContent = title
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-pressed', 'false')
  button.textContent = label
  box.append(heading, button)
  return box
}

export default function ArticleHandoff({ title, connected, change, lit, notify }: {
  title: string; connected: boolean; change: (next: boolean) => void
  lit: boolean; notify: (lit: boolean) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const [same, compare] = useState<boolean>()
  const [tried, observe] = useState(false)
  const restore = useRef(lit)

  useEffect(() => {
    const target = host.current
    if (!target) return
    const box = target.firstElementChild ?? target.appendChild(createSample(title))
    if (!connected) {
      restore.current = false
      notify(false)
      observe(false)
      compare(undefined)
      return
    }
    const heading = box.firstElementChild
    let active = true
    const root = hydrateRoot(box, <InteractiveTitle title={title} restore={restore.current} notify={notify} ready={() => {
      if (active) compare(heading === box.firstElementChild)
    }}/>)
    return () => {
      active = false
      box.remove()
      // The parent may itself be committing. Keep teardown out of that commit.
      queueMicrotask(() => root.unmount())
    }
  }, [title, connected, notify])

  return <section className={ui.handoff} aria-label="标题接管实验">
    <h3>看得见，就能点吗？</h3>
    <p>这是本文标题的副本。试试下面的按钮。</p>
    <div className={ui.switches}>
      <button type="button" aria-pressed={!connected} onClick={() => change(false)}>只有 HTML</button>
      <button type="button" aria-pressed={connected} onClick={() => change(true)}>接上 React</button>
    </div>
    <div className={ui.sample} ref={host} onClick={event => {
      if (!connected && event.target instanceof HTMLButtonElement) observe(true)
    }} />
    <div className={ui.response} role="status">
      {!connected ? tried ? '点到了，标题没变。接上 React 再试一次。' : '按钮已经出现，还没有接上点击事件。' :
        same === undefined ? '正在接管…' : !same ? '这次标题节点被替换了。' :
          lit ? '标题亮了。变的是样式，还是原来那个节点。' : '实测还是同一个标题节点。现在点一下按钮。'}
    </div>
    <p>React 用 hydrateRoot 对齐已有的 DOM，接好事件。这个过程叫水合。切回「只有 HTML」可重新试一次。</p>
  </section>
}
