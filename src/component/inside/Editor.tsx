import { useLayoutEffect, useRef, useState } from 'react'
import { BookMarked, Play, RotateCcw } from 'lucide-react'
import { Preview } from '../posts/react-for-vue/play/Preview'
import { useRunner } from '../posts/react-for-vue/play/useRunner'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import x from './Examples.module.css'

const initial = `import { useState } from 'react'

export default function App() {
  const [n, setN] = useState(0)
  const like = () => setN(n + 1)
  return <button onClick={like}>
    阿橘 · {n} 赞
  </button>
}`

export default function Editor(props: ExampleProps) {
  const { topic, choose } = props
  const [source, set] = useState(initial)
  const [draft, save] = useState<string>()
  const [notice, say] = useState('试试改掉「阿橘」')
  const editor = useRef<HTMLTextAreaElement>(null)
  const output = useRef<HTMLDivElement>(null)
  const { run, submit, receive, status, problem } = useRunner(initial, true)
  useLayoutEffect(() => {
    // Offscreen frames can defer the paint callback that signals a ready preview.
    const box = output.current
    if (!run || !box || box.getBoundingClientRect().top < 0 || box.closest('[data-paused=true]')) return
    box.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [run])
  function write(value: string) {
    set(value)
    submit(value, 'pause')
    say('')
  }
  function compile() {
    choose('compiler')
    submit(source, 'now')
    say('')
  }
  const controls = topic.id === 'draft' ? <button className={s.action} type="button" disabled={draft === undefined}
    onClick={() => { if (draft !== undefined) write(draft); say('已恢复，等待手动运行') }}>恢复草稿</button>
    : topic.id === 'sandbox' ? <button type="button" className={s.action} onClick={compile}>重新运行</button>
    : <button className={s.action} type="button" onClick={() => { write(initial); choose('editor') }}><RotateCcw size={15}/>恢复初始代码</button>
  return <Scene {...props} controls={controls} hint="改一改文字，再点运行">
    <div className={s.mast}><strong>动手写</strong><button className={x.save} {...pin('draft', props)}
      onClick={() => { save(source); say('已暂存，离开示例后清空'); choose('draft') }}><BookMarked size={16}/>暂存草稿</button></div>
    <div className={x.body}>
      <div className={x.editor} data-pin="editor" data-selected={topic.id === 'editor'}>
        <div>App.tsx</div>
        <textarea ref={editor} spellCheck={false} autoCapitalize="off" aria-label="示例 App.tsx" value={source}
          onFocus={() => choose('editor')} onChange={e => write(e.target.value)}/>
      </div>
      <div className={x.run}>
        <span role="status">{notice || status}</span>
        <button {...pin('compiler', props)} onClick={compile}><Play size={15}/>运行</button>
      </div>
      {problem && <p role="alert" className={x.error}>{problem.line && '第 ' + problem.line + ' 行 · '}{problem.error}</p>}
      <div className={x.frame} data-pin="sandbox" data-selected={topic.id === 'sandbox'} ref={output}>
        <button type="button" onClick={() => choose('sandbox')}>{run ? 'React 预览 · 查看隔离方式' : '预览区 · 点运行后生成'}</button>
        {run && <Preview key={run.id} {...run} receive={receive} close={() => editor.current?.focus()}/>}
      </div>
    </div>
  </Scene>
}
