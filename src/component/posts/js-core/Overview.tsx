import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { chapterAt, jsChapters } from '../../../../shared/ai/chapters'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { lessonMode } from '../event-loop/lessonMode'

const groups = [
  { label: '值是什么', nodes: [1], link: '变量可以换一个指向。原来指向的文章对象还在。' },
  { label: '变量从哪来', nodes: [2, 3], link: '沿着定义的位置找到的变量，稍后执行回调时仍然可以访问。' },
  { label: '操作的是谁', nodes: [4, 5], link: '在原型上找到方法，调用时的接收者仍然可以是文章本身。' },
  { label: '何时执行', nodes: [6, 7], link: '请求成功后，已登记的 then 回调进入微任务队列，等当前同步代码结束。' },
]
const reasons = [
  'articleA 是一个对象。赋给 current 的是指向它的引用。',
  '函数里没有声明 current，就沿函数定义时的外层作用域找。',
  '回调创建时就能访问外面的 current。等到执行时，读到的是那一刻的值。',
  '调用 current.like() 时，普通方法里的 this 指向这次读取的文章对象。',
  '文章自己没有 like 时，沿着原型链继续找。可以共用方法，各自保存点赞数。',
  'save 立即收到文章 ID，返回 Promise。then 登记成功后要做的事。',
  '收到回复后，成功回调作为微任务执行。这时用户可能早已换了文章。',
]
function groupFor(id: number) {
  return Math.max(0, groups.findIndex(group => group.nodes.includes(id)))
}

function Source({ id, pick }: { id: number; pick: (id: number) => void }) {
  function token(text: string, n: number) {
    return <button data-tint={groupFor(n)} aria-pressed={id === n} onClick={() => pick(n)}>{text}</button>
  }
  return <div className="js-source" role="group" aria-label="点击代码查原理">
    <div>let {token('current', 2)} = {token('articleA', 1)}</div>
    <div>function likeCurrent() {'{'}</div>
    <div>  {token('save', 6)}(current.id){token('.then', 7)}({token('() =>', 3)} {'{'}</div>
    <div>    {token('current', 4)}.{token('like()', 5)}</div>
    <div>{'  })\n}'}</div>
  </div>
}

function Atlas({ start, dismiss }: { start: number; dismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [id, select] = useState(start)
  const [open, expand] = useState(start ? groupFor(start) : -1)
  const [connection, connect] = useState(false)
  function pick(n: number) {
    select(n)
    expand(groupFor(n))
    connect(false)
  }
  function close() {
    ref.current?.close()
    dismiss()
  }
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const group = groups[open]
  return <dialog className="js-box js-atlas" ref={ref} aria-label="JavaScript 全景图"
    onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="js-sheet">
      <div className="js-between"><strong>一段代码，四个问题</strong><button aria-label="关闭全景图" onClick={close}>×</button></div>
      <Source id={id} pick={pick} />
      <div className="js-questions">
        {groups.map(({ label, nodes }, i) => <button key={label} data-tint={i} aria-pressed={open === i} onClick={() => pick(nodes[0])}>{label}？</button>)}
      </div>
      {group ? <>
        <div className="js-buttons" data-tint={open}>
          {group.nodes.map(n => <button key={n} aria-pressed={id === n && !connection} onClick={() => pick(n)}>{jsChapters[n - 1].title}</button>)}
          <button aria-pressed={connection} onClick={() => connect(!connection)}>{group.nodes.length > 1 ? '看联系' : '看引用'}</button>
        </div>
        <div className="js-reason" role="status">{connection ? group.link : reasons[id - 1]}</div>
        <a href={'#heading-' + id} onClick={() => {
          close()
          const target = document.getElementById('heading-' + id)
          if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }) }
        }}>到第 {id} 章动手试试 →</a>
      </> : <div className="js-reason">点一个问题，或者直接点上面带颜色的代码。</div>}
    </div>
  </dialog>
}

export function MapLink() {
  const { activeId, headings } = useContext(articleHeadingsContext)
  const [menus, setMenus] = useState<{ side: Element; top: Element }>()
  const [origin, show] = useState<HTMLElement>()
  const mode = useContext(lessonMode)
  const id = chapterAt(activeId)?.id ?? 0
  useEffect(() => {
    if (!headings.length) return
    const side = document.querySelector('.content-with-toc > .toc')
    const top = document.querySelector('main .article-actions')
    if (side && top) setMenus({ side, top })
  }, [headings])
  if (mode === 'read') return null
  return <>
    <button className="js-link" onClick={e => show(e.currentTarget)}>查看全景图 ↗</button>
    {menus && createPortal(<button className="js-rail" onClick={e => show(e.currentTarget)}>
      <b>JS 全景图 ↗</b>
      {groups.map((g, i) => <span key={i} data-tint={i} data-active={g.nodes.includes(id)}>{g.label}</span>)}
    </button>, menus.side)}
    {menus && createPortal(<button className="article-action js-mobile" onClick={e => show(e.currentTarget)}>全景图</button>, menus.top)}
    {origin && <Atlas start={id} dismiss={() => { show(undefined); origin.focus({ preventScroll: true }) }} />}
  </>
}

export function CodeMap({ children }: { children: ReactNode }) {
  const [id, pick] = useState(2)
  const [source, show] = useState(false)
  const reading = useContext(lessonMode) === 'read'
  return <>
    <section className="js-box" aria-label="读懂点赞代码" data-knowledge-exclude="" hidden={reading}>
      <div className="js-between">
        <small>{source ? '可复制的示例代码' : '点带颜色的代码，看看它在做什么。'}</small>
        <button aria-pressed={source} onClick={() => show(!source)}>{source ? '回到点读' : '查看源码'}</button>
      </div>
      {!source && <>
        <Source id={id} pick={pick} />
        <div className="js-reason" role="status">{reasons[id - 1]}</div>
        <a href={'#heading-' + id}>{jsChapters[id - 1].title} · 去试试 →</a>
      </>}
    </section>
    <div hidden={!reading && !source}>{children}</div>
  </>
}
