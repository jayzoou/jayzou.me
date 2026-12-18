import { useLayoutEffect, useRef, useState } from 'react'
import { Check, Copy, Crosshair, Play, RotateCcw, Undo2 } from 'lucide-react'
import { useClipboardFeedback } from '../../../../lib/useClipboardFeedback'
import { Preview } from './Preview'
import { exercise, type Topic } from './tasks'
import type { Practice } from './progress'
import type { Topic as Part } from '../guide'
import { useRunner } from './useRunner'
import './editor.css'

type Props = {
  topic: Topic; deep: boolean; part?: Part; practice?: Practice
  saved: boolean; save: (patch: Practice) => void; close: () => void
}

// Only map actions present in the simplified local Agent.
const locations: Partial<Record<Part, string>> = {
  draft: 'value={draft}', send: 'function act()', status: 'const label =',
  reply: '<section>{reply', stream: 'const next =', stop: 'if (busy) {', late: 'const timer =',
}

function lineOf(code: string, part: string) {
  const index = code.indexOf(part)
  return index < 0 ? undefined : code.slice(0, index).split('\n').length
}

function reveal(field: HTMLTextAreaElement, numbers: HTMLDivElement, line: number, select: boolean) {
  const lines = field.value.split('\n')
  const start = line === 1 ? 0 : lines.slice(0, line - 1).join('\n').length + 1
  if (select) {
    field.focus({ preventScroll: true })
    field.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0))
  }
  const row = numbers.children[line - 1]
  if (row instanceof HTMLElement) field.scrollTop = Math.max(0, row.offsetTop - field.clientHeight / 3)
  field.scrollLeft = 0
  numbers.scrollTop = field.scrollTop
}

const views = ['对照', '代码', '预览'] as const

export function Editor({ topic, deep, part, practice, saved, save, close }: Props) {
  const [task] = useState(() => exercise(topic, deep))
  const [initial] = useState(practice)
  const start = initial?.code ?? task.source
  const [code, change] = useState(start)
  const inSync = saved && code === (practice?.code ?? task.source)
  const [undo, remember] = useState<string>()
  const [help, explain] = useState(false)
  const [atTask, focusTask] = useState(false)
  const [auto, toggle] = useState(!initial?.manual)
  const [view, choose] = useState<typeof views[number]>('对照')
  const field = useRef<HTMLTextAreaElement>(null)
  const numbers = useRef<HTMLDivElement>(null)
  const composing = useRef(false)
  const { state, copy } = useClipboardFeedback()
  const { submit, run, problem, status, logs, receive } = useRunner(start, initial?.manual)
  const target = lineOf(code, task.before) ?? lineOf(code, task.after)
  const focus = part && locations[part]
  const here = focus ? lineOf(code, focus) : undefined
  const line = problem?.line ?? (atTask ? target : here) ?? target
  const [place, jump] = useState<{ line: number; select: boolean; cursor?: number }>(() => {
    const cursor = here ? undefined : initial?.cursor
    const row = cursor === undefined ? line ?? 1 : start.slice(0, cursor).split('\n').length
    return { line: row, select: false, cursor }
  })

  useLayoutEffect(() => {
    if (place.cursor !== undefined) field.current!.setSelectionRange(place.cursor, place.cursor)
    reveal(field.current!, numbers.current!, place.line, place.select)
  }, [place])

  function update(value: string, mode: 'now' | 'pause' | 'auto') {
    change(value)
    const cursor = mode === 'now' || value === task.source ? undefined : field.current?.selectionStart
    save({ code: value === task.source ? undefined : value, cursor })
    submit(value, mode)
  }

  function replace(value: string) {
    remember(code)
    update(value, 'now')
    focusTask(true)
    explain(false)
    choose('对照')
    jump({ line: lineOf(value, task.before) ?? lineOf(value, task.after) ?? 1, select: false })
  }

  function locate(at: number) {
    if (view === '预览') choose('对照')
    explain(false)
    jump({ line: at, select: true })
  }

  function insert(token: string) {
    const input = field.current!
    const at = input.selectionStart
    const selected = input.value.slice(at, input.selectionEnd)
    const pair = token !== '=>'
    const text = pair ? token[0] + selected + token[1] : token
    input.focus({ preventScroll: true })
    input.setRangeText(text, at, input.selectionEnd, 'end')
    if (pair && !selected) input.setSelectionRange(at + 1, at + 1)
    update(input.value, auto ? 'auto' : 'pause')
  }

  return <div className="rv-editor" data-view={view}>
    <div className="rv-goal">
      <span>{part && '本地模拟 · '}{task.goal}</span>
      {here && target && here !== target && <button onClick={() => {
        locate(atTask ? here : target)
        focusTask(!atTask)
      }}>{atTask ? '回到选中行' : '定位练习'}</button>}
      <button aria-expanded={help} onClick={() => explain(!help)}>{help ? '收起' : '提示'}</button>
    </div>
    {help && <div className="rv-help">
      {task.hint}
      <button onClick={() => replace(task.solution)} disabled={code === task.solution}>试用参考写法</button>
      <small>替换后可撤销。只运行你信任的代码。</small>
    </div>}
    <div className="rv-play-controls">
      <div className="rv-views" role="group" aria-label="编辑区布局">
        {views.map(v => <button key={v} aria-pressed={v === view} onClick={() => choose(v)}>{v}</button>)}
      </div>
      <label className="rv-check"><input type="checkbox" checked={auto} onChange={event => {
        toggle(event.target.checked)
        save({ manual: !event.target.checked })
        submit(code, event.target.checked ? 'now' : 'pause')
      }}/>自动<span>运行</span></label>
      <button className="rv-primary" title="运行代码 (Ctrl / ⌘ + Enter)" onClick={() => submit(code, 'now')}><Play size={15}/>运行</button>
    </div>
    {problem && <div className="rv-issue" role="alert">
      {problem.line && <button onClick={() => locate(problem.line!)}>第 {problem.line} 行</button>}
      <span>{status} · {problem.error}{run && '（预览仍为上次结果）'}</span>
    </div>}
    <div className="rv-panels">
      <section aria-label="代码编辑区" className="rv-edit-pane">
        <div className="rv-pane-title"><strong>App.tsx</strong>
          {line && <button onClick={() => locate(line)} title="定位到代码或报错行" aria-label={'定位到第 ' + line + ' 行'}>
            <Crosshair size={15}/>L{line}
          </button>}
          <button onClick={() => void copy(code)} aria-label={state === 'copied' ? '已复制代码' : '复制编辑的代码'} title="复制整段代码">
            {state === 'copied' ? <Check size={16}/> : <Copy size={16}/>}<span>复制</span>
          </button>
          {undo !== undefined && <button onClick={() => replace(undo)} aria-label="撤销替换" title="撤销替换"><Undo2 size={16}/><span>撤销</span></button>}
          <button title="恢复起始代码" disabled={code === task.source} onClick={() => replace(task.source)}><RotateCcw size={15}/>重置</button>
        </div>
        <div className="rv-symbols" role="group" aria-label="插入常用符号">
          {['{}', '()', '<>', '[]', "''", '=>'].map(token =>
            <button key={token} onMouseDown={e => e.preventDefault()} onClick={() => insert(token)}>{token}</button>)}
        </div>
        {state === 'failed' && <button onClick={() => { field.current?.focus(); field.current?.select() }}>复制失败，点此选中全部代码</button>}
        <div className="rv-source-input">
          <div ref={numbers} aria-hidden="true">
            {code.split('\n').map((text, i) => <span data-number={i + 1} data-focus={line === i + 1} key={i}>{text || ' '}</span>)}
          </div>
          <textarea ref={field} value={code} aria-label="编辑 React 代码" spellCheck={false}
            autoCapitalize="off" autoCorrect="off" autoComplete="off" wrap="soft"
            onScroll={event => { numbers.current!.scrollTop = event.currentTarget.scrollTop }}
            onCompositionStart={() => { composing.current = true }}
            onCompositionEnd={event => {
              composing.current = false
              if (auto) submit(event.currentTarget.value, 'auto')
            }}
            onChange={event => update(event.target.value, auto && !composing.current ? 'auto' : 'pause')}
            onKeyDown={event => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                submit(code, 'now')
              }
            }}/>
        </div>
      </section>
      <section aria-label="预览区" className="rv-result-pane">
        <div className="rv-pane-title"><strong>实时预览</strong><small role="status">{status}</small></div>
        {run ? <Preview key={run.id} {...run} receive={receive} close={close}/> :
          <small className="rv-wait">{problem ? '修改代码后再试一次' : status}</small>}
        {logs.length > 0 && <div className="rv-play-log" role="log" aria-label="运行日志">
          <b>日志</b><code>{logs.join('\n')}</code>
        </div>}
      </section>
    </div>
    <div className="rv-play-foot">
      <small aria-live="polite" data-saved={inSync}>
        {inSync ? '已保存到本机' : '未保存，离开前请复制代码'}
        <span> · 每次运行会重置预览{deep && ' · 可用 console.log 观察结果'}</span>
      </small>
      <button aria-pressed={!!practice?.done} onClick={() => save({ done: !practice?.done })}>
        <Check size={16}/>{practice?.done ? '已完成' : '标为完成'}
      </button>
    </div>
  </div>
}
