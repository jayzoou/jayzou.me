import { useEffect, useRef, useState, type ComponentType } from 'react'
import { MDXProvider } from '@mdx-js/react'
import { createApp, h, nextTick, ref } from 'vue'
import { ChevronDown, Power } from 'lucide-react'
import { Link } from 'react-router-dom'
import CodeBlock from '../CodeBlock'
import { codeLabel } from '../codeLabel'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import c from './Details.module.css'

const Code = import.meta.glob<ComponentType>('./CartCode.mdx', { eager: true, import: 'default' })['./CartCode.mdx']
const components = { pre: CodeBlock }
const initial = { count: 1, before: '1', after: '1' }

export default function Cart(props: ExampleProps) {
  const { topic, choose } = props
  const host = useRef<HTMLDivElement>(null)
  const [mounted, mount] = useState(true)
  const [snapshot, record] = useState(initial)
  const [node, read] = useState('1')
  const [expanded, reveal] = useState(false)
  const [framework, label] = useState(true)

  useEffect(() => {
    const root = host.current
    if (!root || !mounted) return
    let live = true
    const count = ref(1)
    const output = ref<HTMLElement>()
    async function add() {
      count.value++
      const before = output.value?.textContent ?? ''
      await nextTick()
      if (live) record({ count: count.value, before, after: output.value?.textContent ?? '' })
    }
    const app = createApp({
      setup: () => () => h('div', { class: c.cart }, [
        h('span', '橘子汽水'), h('output', { ref: output }, String(count.value)), ' 罐',
        h('button', { type: 'button', onClick: add }, '加一罐'),
      ]),
    })
    app.mount(root)
    const observer = new MutationObserver(() => {
      if (live) read(output.value?.textContent ?? '')
    })
    if (output.value) observer.observe(output.value, { subtree: true, characterData: true, childList: true })
    return () => {
      live = false
      observer.disconnect()
      app.unmount()
    }
  }, [mounted])

  function toggle() {
    choose('vue')
    mount(!mounted)
    record(initial)
    read('1')
  }
  return <Scene {...props} hint="加一罐，对照写入前后的页面读数"
    extra={<Link to="?part=vue-lab#lab">看双框架实验 →</Link>}>
    <div className={s.mast}><strong>阿橘的小店</strong>
      <button {...pin('vue', props)} className={c.small} onClick={toggle}><Power size={15}/>{mounted ? '卸载 Vue' : '装回 Vue'}</button>
    </div>
    <div className={c.body}>
      <div className={c.cartDemo} data-pin="click" data-selected={topic.id === 'click'} onClick={() => choose('click')}>
        <div ref={host}/>
        {!mounted && <button className={c.empty} type="button" onClick={event => { event.stopPropagation(); toggle() }}>购物车已卸载，点这里装回</button>}
        {mounted && <div className={c.ticks} aria-live="polite">
          <span>写入时<strong>数据 {snapshot.count} · DOM {snapshot.before}</strong></span>
          <span>nextTick 后<strong>数据 {snapshot.count} · DOM {snapshot.after}</strong></span>
        </div>}
      </div>
      <button {...pin('inspector', props)} className={c.line} aria-expanded={expanded}
        onClick={() => { choose('inspector'); reveal(!expanded) }}>
        <code>{mounted ? '<output>' + node + '</output>' : '节点已移除'}</code>
        <small>观察节点</small><ChevronDown size={16}/>
      </button>
      {expanded && <div className={c.report} role="status">{mounted ? '购物车 → 数量节点 → 文本「' + node + '」' : '已停止观察'}</div>}
      <div className={c.code} data-pin="language" data-selected={topic.id === 'language'} onClick={() => choose('language')}>
        <button type="button" className={c.mode} onClick={() => label(!framework)}>{framework ? '改用语言名' : '改用框架名'}</button>
        <codeLabel.Provider value={framework ? 'Vue' : undefined}><MDXProvider components={components}><Code/></MDXProvider></codeLabel.Provider>
      </div>
    </div>
  </Scene>
}
