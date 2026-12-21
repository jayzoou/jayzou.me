import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { expandChapter } from '../../../lib/useChapterJump'
import { useLocation } from 'react-router-dom'
import { LessonMap, MapActions, MapChapter } from '../../lab/LessonMap'
import { chapterAt, jsChapters } from '../../../../shared/ai/chapters'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { lessonMode } from '../event-loop/lessonMode'

const groups = [
  { label: '值是什么', nodes: [1], link: '换猫改变 current，换围巾改变阿橘。' },
  { label: '变量从哪来', nodes: [2, 3], link: '沿着定义的位置找到的变量，稍后执行回调时仍然可以访问。' },
  { label: '操作的是谁', nodes: [4, 5], link: '在原型上找到方法，调用时的接收者仍然可以是阿橘自己。' },
  { label: '何时执行', nodes: [6, 7], link: '请求成功后，已登记的 then 回调进入微任务队列，等当前同步代码结束。' },
]
const reasons = [
  'orange 代表阿橘。current 和 orange 可以同时指向它。',
  '函数里没有声明 current，就沿函数定义时的外层作用域找。',
  '回调创建时就能访问外面的 current。等到执行时，读到的是那一刻的值。',
  '调用 current.like() 时，普通方法里的 this 指向此刻正在看的猫。',
  '猫自己没有 like 时，沿着原型链继续找。可以共用方法，各自保存点赞数。',
  'save 立即收到猫的编号，返回 Promise。then 登记成功后要做的事。',
  '收到回复后，成功回调作为微任务执行。这时用户可能早已划到了下一张照片。',
]
function groupFor(id: number) {
  return Math.max(0, groups.findIndex(group => group.nodes.includes(id)))
}

function Source({ id, pick }: { id: number; pick: (id: number) => void }) {
  function token(text: string, n: number) {
    return <button data-tint={groupFor(n)} aria-pressed={id === n} onClick={() => pick(n)}>{text}</button>
  }
  return <div className="js-source" role="group" aria-label="点击代码查原理">
    <div>let {token('current', 2)} = {token('orange', 1)}</div>
    <div>function likeCurrent() {'{'}</div>
    <div>  {token('save', 6)}(current.id){token('.then', 7)}({token('() =>', 3)} {'{'}</div>
    <div>    {token('current', 4)}.{token('like()', 5)}</div>
    <div>{'  })\n}'}</div>
  </div>
}

function Atlas({ start, dismiss }: { start: number; dismiss: () => void }) {
  const [id, select] = useState(start)
  const [open, expand] = useState(start ? groupFor(start) : -1)
  const [connection, connect] = useState(false)
  function pick(n: number) {
    select(n)
    expand(groupFor(n))
    connect(false)
  }
  const group = groups[open]
  return <LessonMap title="一个赞里的 JavaScript" dismiss={dismiss} className="js-box js-sheet">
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
      <MapChapter chapter={id}>再看{jsChapters[id - 1].title} →</MapChapter>
    </> : <div className="js-reason">点一个问题，或者直接点上面带颜色的代码。</div>}
  </LessonMap>
}

function MapLink() {
  const { activeId } = useContext(articleHeadingsContext)
  const [visible, show] = useState(false)
  const mode = useContext(lessonMode)
  const id = chapterAt(activeId)?.id ?? 0
  if (mode === 'read') return null
  return <>
    <button type="button" className="js-link" aria-haspopup="dialog" onClick={() => show(true)}>拆开点赞代码 ↗</button>
    {(activeId === 'heading-23' || id > 0) && <MapActions title="一个赞里的 JS ↗" mobileTitle="拆解点赞" open={() => show(true)}>
      {groups.map((g, i) => <span key={i} data-tint={i} data-active={g.nodes.includes(id)}>{g.label}</span>)}
    </MapActions>}
    {visible && <Atlas start={id} dismiss={() => show(false)} />}
  </>
}

export function FurtherReading({ children }: { children: ReactNode }) {
  const { hash } = useLocation()
  const group = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    if (target && group.current?.contains(target)) expandChapter(target)
  }, [hash])
  return <div className="js-more" ref={group}>
    <div className="js-between" data-knowledge-exclude="">
      <strong>选读 · 照相馆里的四个问题</strong>
      <MapLink />
    </div>
    {children}
  </div>
}

export function StudioChapter({ title, topics, children }: { title: string; topics: string; children: ReactNode }) {
  return <details className="prose" data-chapters="">
    <summary>{title}<small>{topics}</small></summary>
    {children}
  </details>
}

export function FollowUp({ title, children }: { title: string; children: ReactNode }) {
  return <details className="prose js-follow" data-chapters="">
    <summary>{title}</summary>
    {children}
  </details>
}

export function CodeMap({ children }: { children: ReactNode }) {
  const [id, pick] = useState(2)
  const [source, show] = useState(false)
  const reading = useContext(lessonMode) === 'read'
  return <>
    <section id="like-code" data-lab-anchor="" className="js-box" aria-label="读懂点赞代码" data-knowledge-exclude="" hidden={reading}>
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
