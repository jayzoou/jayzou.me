import { sessionData } from './edition'
import { useEffect, useRef, useState } from 'react'
import { CodeXml, Download as DownloadIcon, RotateCcw } from 'lucide-react'
import { project } from './project'
import { steps } from './steps'
import { units, type BuildId } from './course'
import type { Progress } from './progress'
import { chatKey } from './progress'
import './build.css'

type Turn = { question: string; text: string }

function checkedTurns(value: unknown): Turn[] {
  if (!Array.isArray(value)) return []
  return value.slice(-20).filter(t => typeof t?.question === 'string' && typeof t.text === 'string')
    .map(t => ({ question: t.question.slice(0, 200), text: t.text.slice(0, 1000) }))
}

// 只有预览需要把完成的轮次带到下一节，练习源码可以单独离线运行。
const bridge = `<script>
const notify = data => parent.postMessage(data, '*')
composer.addEventListener('submit', () => notify({ tried: true }))
window.addEventListener('message', event => {
  if (event.source !== parent || !Array.isArray(event.data?.history)) return
  restore(event.data.history)
  if (typeof database !== 'undefined') database.turns = turns.slice()
  const resize = () => notify({ height: document.body.offsetHeight })
  new ResizeObserver(resize).observe(document.body)
  resize()
}, { once: true })
document.addEventListener('turns-changed', () => notify({ turns }))
</script>`

type Props = { id: BuildId; progress: Progress; final?: boolean }

export function Sandbox({ source, title, bridge, initial, receive }: {
  source: string; title: string; bridge: string; initial: () => object; receive: (data: Record<string, unknown>) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [height, size] = useState<number>()
  const [active, activate] = useState(false)
  const [ready, reveal] = useState(false)
  const measured = height !== undefined
  useEffect(() => {
    // Let the child lay out at its measured size before enabling input.
    if (!measured) return
    const id = requestAnimationFrame(() => reveal(true))
    return () => cancelAnimationFrame(id)
  }, [measured])
  useEffect(() => {
    function handle(event: MessageEvent) {
      if (!frame.current || event.source !== frame.current.contentWindow) return
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (Number.isFinite(data.height)) size(Math.min(1000, Math.max(190, data.height)))
      else receive(data)
    }
    window.addEventListener('message', handle)
    activate(true)
    return () => window.removeEventListener('message', handle)
  }, [receive])
  function resume() {
    frame.current?.contentWindow?.postMessage(initial(), '*')
  }
  if (!active) return <div className="no-preview">可从下方查看代码与搭建步骤。</div>
  return <iframe ref={frame} title={title} sandbox="allow-scripts allow-forms" style={{ height: height ?? 310, visibility: ready ? 'visible' : 'hidden' }}
    srcDoc={source.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'">`)
      .replace('</body>', bridge + '</body>')} onLoad={resume}/>
}

function Preview({ source, fixed, progress, onMemory }: {
  source: string; fixed: boolean; progress: Progress; onMemory: (error: boolean) => void
}) {
  return <Sandbox title="阿橘面试教练" source={source} bridge={bridge} initial={() => {
    let history: Turn[] = []
    try { history = checkedTurns(JSON.parse(sessionData.getItem(chatKey) ?? '[]')) }
    catch { onMemory(true) }
    return { history }
  }} receive={data => {
    if (data.tried) progress.mark('tried')
    if (fixed && Array.isArray(data.turns)) {
      try { sessionData.setItem(chatKey, JSON.stringify(checkedTurns(data.turns))) }
      catch { onMemory(true) }
    }
  }}/>
}

export function Download({ source, name, label }: { source: string; name: string; label: string }) {
  function download() {
    const url = URL.createObjectURL(new Blob([source], { type: 'application/octet-stream' }))
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <button className="inline-link" onClick={download}><DownloadIcon size={15}/>{label}</button>
}


export function Build({ id, progress, final = false }: Props) {
  const [mode, change] = useState<'previous' | 'bug' | 'current'>('current')
  const fixed = mode === 'current'
  const previous = units[units.findIndex(u => u.id === id) - 1]
  const prior = previous && previous.id !== 'challenge' ? previous.id : undefined
  const selected = prior && mode === 'previous' ? prior : id
  const [attempt, reset] = useState(0)
  const [temporary, fail] = useState(false)
  const data = steps[id]
  const { source, v } = project(selected, mode !== 'bug', undefined, final)
  const { focus } = project(id, true)
  function clear() {
    try {
      if (checkedTurns(JSON.parse(sessionData.getItem(chatKey) ?? '[]')).length && !confirm('清空本标签页的练习对话？学习进度会保留。')) return
      sessionData.removeItem(chatKey)
    } catch { fail(true) }
    reset(attempt + 1)
  }
  return <>
    <p className="intro">{final ? '同一个输入框，现在能逐段回复、接着追问、查证保存结果，也能在冲突后找回草稿。用你自己的问题做一次完整验收。' : data.intro}</p>
    <section className="bench" id="preview" aria-label="项目实作">
      <div className="between bench-head">
        <b>V{v} <span>{final ? '完整对话框' : steps[selected].action}</span></b>
        {!final && <div className="variant" role="group" aria-label="对比本节改动">
          {prior && <button aria-pressed={mode === 'previous'} onClick={() => change('previous')}>上节成品</button>}
          <button aria-pressed={mode === 'bug'} onClick={() => change('bug')}>{prior ? '复现问题' : '只有表单'}</button>
          <button aria-pressed={fixed} onClick={() => change('current')}>本节成品</button>
        </div>}
      </div>
      <p className="instruction">{final ? '先选「正常对话」发一句，再切换下面的故障场景。每次选择只作用于下一条消息。' : mode === 'previous' ? steps[selected].next : fixed ? data.goal : data.before}</p>
      <Preview key={attempt + mode} progress={progress} source={source} fixed={fixed} onMemory={fail}/>
      <div className="between bench-bottom">
        <button className="quiet" onClick={clear}><RotateCcw size={14}/>清空对话</button>
        {fixed ? <Download source={source} name={'chat-v' + v + '.html'} label={'下载 V' + v + ' 源码'}/> :
          <button className="inline-link" onClick={() => change('current')}>应用本节修改 →</button>}
      </div>
    </section>
    <p className="storage-note">{temporary ? '当前浏览器无法保留对话。' : !fixed ? '对比时的消息不会写入成品。切回本节成品会恢复之前已完成的问答。' :
      '本标签页依次带入最近 20 轮完整对话。下载文件从空白开始，双击即可离线运行。'}</p>
    {!final && <section className="explain" id="build">
      <h2>{data.principle}</h2>
      <ol className="directions">{data.instructions.map(text => <li key={text}>{text}</li>)}</ol>
      <div className="code-caption"><CodeXml size={16}/>这一步的关键代码</div>
      <pre tabIndex={0}><code>{focus}</code></pre>
    </section>}
    <details className="acceptance file-view">
      <summary>查看{mode === 'bug' ? '问题版' : '成品'}完整代码 · chat-v{v}.html</summary>
      <pre tabIndex={0}><code>{source}</code></pre>
    </details>
  </>
}
