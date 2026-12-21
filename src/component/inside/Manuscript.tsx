import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Check, PencilLine, Shuffle } from 'lucide-react'
import { htmlFor, edited, original, presets, type Manuscript } from './manuscriptData'
import { questions } from './evidence'
import Sheet from './Sheet'
import s from './Sheet.module.css'

type EditProps = { draft: Manuscript; save: (value: Manuscript) => void }
export function EditManuscript({ draft, save }: EditProps) {
  const [open, setOpen] = useState(false)
  function apply(value: Pick<Manuscript, 'title' | 'body'>) {
    save({ title: value.title, body: value.body, revision: draft.revision + 1 })
    setOpen(false)
  }
  const selected = presets.findIndex(item => item.title === draft.title && item.body === draft.body)
  return <div className={s.actions}>
    <button className={s.tool} onClick={() => setOpen(true)} aria-haspopup="dialog"><PencilLine size={15}/>改原稿</button>
    <button className={s.tool} onClick={() => apply(presets[(selected + 1) % presets.length])}><Shuffle size={14}/>换一份</button>
    {open && <Sheet title="改一份自己的原稿" close={() => setOpen(false)}>
      <Editor draft={draft} save={apply}/>
    </Sheet>}
  </div>
}

function Editor({ draft, save }: { draft: Manuscript; save: (value: Pick<Manuscript, 'title' | 'body'>) => void }) {
  const [title, setTitle] = useState(draft.title)
  const [body, setBody] = useState(draft.body)
  return <form className={s.form} onSubmit={e => {
    e.preventDefault()
    if (title.trim() && body.trim()) save({ title: title.trim(), body: body.trim() })
  }}>
    <p>修改会出现在网页和阿橘的演示资料中。只在本页使用，刷新后恢复。</p>
    <label>标题 <small>{title.length} / 20</small>
      <input aria-label="标题" required maxLength={20} value={title} onChange={e => setTitle(e.target.value)}/>
    </label>
    <label>一句正文 <small>{body.length} / 40</small>
      <input aria-label="一句正文" required maxLength={40} value={body} onChange={e => setBody(e.target.value)}/>
    </label>
    <footer>
      <button className={s.tool} type="button" onClick={() => { setTitle(original.title); setBody(original.body) }}>还原示例</button>
      <button disabled={!title.trim() || !body.trim()} type="submit"><Check size={16}/>用这份原稿</button>
    </footer>
  </form>
}

export function RecordSheet({ draft, close }: { draft: Manuscript; close: () => void }) {
  const [html, setHtml] = useState(false)
  const local = edited(draft)
  return <Sheet title="阿橘能查到什么？" close={close}>
    <div className={s.record}>
      <p>构建时，parse5 解析静态 HTML，按标题提取正文，跳过按钮。读者后来点的赞也不会写进资料。</p>
      <div className={s.tabs}>
        <button className={s.tool} aria-pressed={!html} onClick={() => setHtml(false)}>章节资料</button>
        <button className={s.tool} aria-pressed={html} onClick={() => setHtml(true)}>网页 HTML</button>
      </div>
      {html ? <pre>{htmlFor(draft)}</pre> : <dl>
        <dt>来源</dt><dd>{local ? '我的原稿 · 仅本地演示' : '简明 JavaScript · 原文节选'}</dd>
        <dt>章节</dt><dd>{draft.title}</dd>
        <dt>正文</dt><dd>{draft.body}</dd>
        {!local && <><dt>定位</dt><dd><Link to={'/posts/js_core/?mode=read#heading-' + questions[1].section}>读本站原文 <ArrowUpRight size={14}/></Link></dd></>}
      </dl>}
      <small>{local ? '这份改稿不会发布，也不会发送给模型。' : '展示这一节的部分内容。静态 HTML 已简化。'}</small>
    </div>
  </Sheet>
}
