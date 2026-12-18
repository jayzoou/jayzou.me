import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronRight, Code2, X } from 'lucide-react'
import type { Topic } from './tasks'
import type { Topic as Part } from '../guide'
import type { Editor as EditorComponent } from './Editor'
import { draftLimit, names, topics, type Progress } from './progress'
import { rememberLevel, useProgress } from './useProgress'

type Entry = { topic: Topic; part?: Part }
type WorkshopState = { open: (entry: Entry) => void; review: () => void; progress: Progress; count: number }
const WorkshopContext = createContext<WorkshopState | null>(null)

export function Write({ topic, part }: Entry) {
  const { open, progress } = useContext(WorkshopContext)!
  const item = progress.items[topic]
  return <button className="rv-write" data-knowledge-exclude="" aria-haspopup="dialog" onClick={() => open({ topic, part })}>
    <Code2 size={18}/>{part ? '动手改 Agent' : <>动手写 · {names[topic]}
      <span data-done={item?.done}>{item?.done ? '已完成' : item ? '继续练习' : '实时预览'}</span>
    </>}<ChevronRight size={16}/>
  </button>
}

export function ProgressButton() {
  const { count, review } = useContext(WorkshopContext)!
  return <button className="rv-progress-button" aria-haspopup="dialog" onClick={review}
    aria-label={`练习进度，已完成 ${count} / ${topics.length}`}>
    <span>进度</span>{count}/{topics.length}
  </button>
}

export function Resume() {
  const { open, progress: { last, chapter } } = useContext(WorkshopContext)!
  if (!last && (!chapter || chapter === 1)) return null
  return <div className="rv-resume" data-knowledge-exclude="">
    {last && <button onClick={() => open({ topic: last })} aria-haspopup="dialog">
      <Code2 size={17}/>继续练习 · {names[last]}<ChevronRight size={16}/>
    </button>}
    {chapter && chapter > 1 && <a href={'#heading-' + chapter}>{chapter === 7 ? '回到生态地图' : '接着读第 ' + chapter + ' 章'} →</a>}
  </div>
}

type ReviewProps = { deep: boolean; saved: boolean; close: () => void; clear: () => boolean }

function Review({ deep, saved, close, clear }: ReviewProps) {
  const { count, progress, open } = useContext(WorkshopContext)!
  const panel = useRef<HTMLDialogElement>(null)
  const [confirming, confirm] = useState(false)
  const [failed, fail] = useState(false)
  const label = deep ? '深度版' : '入门版'
  useEffect(() => {
    const dialog = panel.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function dismiss() {
    panel.current?.close()
    close()
  }

  return <dialog ref={panel} className="rv-lookup rv-progress" aria-label="练习进度" data-knowledge-exclude=""
    onCancel={event => { event.preventDefault(); dismiss() }}>
    <div className="rv-lookup-top">
      <div className="rv-row">
        <strong>{label} · 练习进度</strong>
        <button aria-label="关闭进度" onClick={dismiss}><X size={18}/></button>
      </div>
      <div className="rv-row">
        <progress value={count} max={topics.length} aria-label="已完成练习"/>
        <small>已完成 {count} / {topics.length}</small>
      </div>
    </div>
    <div className="rv-progress-list">
      {topics.map((topic, i) => {
        const item = progress.items[topic]
        return <button key={topic} data-done={item?.done} aria-haspopup="dialog" onClick={() => {
          dismiss()
          open({ topic })
        }}>
          <span>{item?.done ? <Check size={15}/> : i + 1}</span>{names[topic]}
          <small>{item?.done ? '已完成' : item ? '练习中' : '未开始'}</small>
          <ChevronRight size={15}/>
        </button>
      })}
    </div>
    <div className="rv-progress-note">
      <small>在编辑器里点「标为完成」记录进度。{saved ? '两版分开保存，仅限当前浏览器。' : '当前无法保存，离开前请复制代码。'}</small>
      {failed && <small role="alert">未能清除浏览器中的记录。</small>}
      {confirming ? <>
        <strong>清空{label}的代码和进度？此操作无法撤销。</strong>
        <div className="rv-row">
          <button onClick={() => confirm(false)}>取消</button>
          <button onClick={() => {
            if (clear()) dismiss()
            else { fail(true); confirm(false) }
          }}>确认清空{label}</button>
        </div>
      </> : (progress.chapter || progress.last) && <button className="rv-link" onClick={() => confirm(true)}>清空{label}记录</button>}
    </div>
  </dialog>
}

type Props = { children: ReactNode; deep: boolean; activeId: string; change: (value: boolean) => void }

export function Workshop({ children, deep, change, activeId }: Props) {
  const [entry, setEntry] = useState<Entry>()
  const topic = entry?.topic
  const [Editor, loaded] = useState<typeof EditorComponent>()
  const [failed, fail] = useState(false)
  const panel = useRef<HTMLDialogElement>(null)
  const [review, showReview] = useState(false)
  const level = deep ? 'deep' : 'basic'
  const { progress, practice, saved, clear } = useProgress(level, activeId)
  const count = topics.filter(key => progress.items[key]?.done).length

  function open(next: Entry) {
    practice(next.topic)
    rememberLevel(deep)
    setEntry(next)
  }

  function switchLevel(next: boolean) {
    if (topic && deep !== next) practice(topic, {}, next ? 'deep' : 'basic')
    change(next)
  }

  function close() {
    panel.current?.close()
    setEntry(undefined)
    // Mount the next editor only after showModal, so wrapped line offsets are measurable.
    loaded(undefined)
    fail(false)
  }

  useEffect(() => {
    if (!topic) return
    const dialog = panel.current!
    dialog.showModal()
    const viewport = window.visualViewport
    function fit() {
      if (!viewport) return
      dialog.style.setProperty('--rv-height', viewport.height + 'px')
      dialog.style.setProperty('--rv-top', viewport.offsetTop + 'px')
    }
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    let active = true
    import('./Editor').then(module => {
      if (active) loaded(() => module.Editor)
    }).catch(() => { if (active) fail(true) })
    return () => {
      active = false
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
      dialog.close()
    }
  }, [topic])

  const id = topic + (deep ? '-deep' : '-basic')
  const item = topic && progress.items[topic]
  return <WorkshopContext.Provider value={{ open, progress, count, review: () => showReview(true) }}>
    {children}
    {review && <Review deep={deep} saved={saved} clear={clear} close={() => showReview(false)}/>}
    {topic && <dialog className="rv-workshop" aria-label="React 代码练习" ref={panel} data-knowledge-exclude=""
      onCancel={event => { event.preventDefault(); close() }}>
      <div className="rv-work-head">
        <strong><Code2 size={19}/>{names[topic]}</strong>
        <div className="rv-switch" role="group" aria-label="练习难度">
          <button aria-pressed={!deep} onClick={() => switchLevel(false)}>入门版</button>
          <button aria-pressed={deep} onClick={() => switchLevel(true)}>深度版</button>
        </div>
        <button aria-label="关闭代码练习" onClick={close}><X size={19}/></button>
      </div>
      {Editor ? <Editor key={id} topic={topic} deep={deep} part={entry.part} practice={item}
        saved={saved && (item?.code?.length ?? 0) <= draftLimit} save={patch => practice(topic, patch)} close={close}/> :
        <p role="status">{failed ? '编辑器加载失败，请关闭后重新打开。' : '正在打开编辑器…'}</p>}
    </dialog>}
  </WorkshopContext.Provider>
}
