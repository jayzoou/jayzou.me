import { publicEdition } from '../edition'
import { blindPathFor, learningLinks } from '../../../shared/ai/learningLinks'
import { usePersonalRecords } from '../records'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, CircleX, CodeXml, Lightbulb, Play, RotateCcw, ListChecks } from 'lucide-react'
import { Download } from '../Build'
import { preview } from './material'
import { evaluateTrial, trialDriver, passed, type Proof, type TrialCase, type StreamDraft } from './streamTrial'
import './stream.css'

function CheckRunner({
  source,
  finish,
  fail,
}: {
  source: string
  finish: (p: Proof) => void
  fail: (message: string) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const handlers = useRef({ finish, fail })
  useEffect(() => {
    handlers.current = { finish, fail }
  }, [finish, fail])
  const [normal, progress] = useState<TrialCase>()
  useEffect(() => {
    let stopped = false
    let first: TrialCase | undefined
    const timer = setTimeout(() => handlers.current.fail('验证超时，请先检查预览中的发送和追问按钮。'), 22000)
    function receive(e: MessageEvent) {
      if (stopped || !frame.current || e.source !== frame.current.contentWindow) return
      if (typeof e.data?.studioError === 'string') {
        stopped = true
        handlers.current.fail(e.data.studioError.slice(0, 200))
        return
      }
      if (e.data?.trial !== (first ? 'broken' : 'normal')) return
      try {
        const row = evaluateTrial(e.data)
        if (!first) {
          first = row
          progress(row)
        } else {
          stopped = true
          handlers.current.finish({ version: 1, testedAt: Date.now(), cases: [first, row] })
        }
      } catch {
        stopped = true
        handlers.current.fail('没有读到有效的消息列表。请检查「本次请求」中的内容。')
      }
    }
    window.addEventListener('message', receive)
    return () => {
      stopped = true
      clearTimeout(timer)
      window.removeEventListener('message', receive)
    }
  }, [])
  return (
    <div role="status" className="trial-running">
      <iframe
        hidden
        title="隔离验证"
        sandbox="allow-scripts allow-forms"
        referrerPolicy="no-referrer"
        ref={frame}
        srcDoc={preview(source) + trialDriver}
      />
      {normal ? '2 / 2 模拟结束前断流，再次追问…' : '1 / 2 正常发送「青梧」，再追问代号…'}
    </div>
  )
}

function Report({ proof, previous }: { proof: Proof; previous?: Proof }) {
  return (
    <div className="trial-results">
      {proof.cases.map((row, i) => (
        <details key={row.mode} className={row.passed ? 'met' : 'missed'}>
          <summary>
            {row.passed ? <CheckCircle2 size={17} /> : <CircleX size={17} />}
            <b>{i ? '结束前断流' : '正常对话'}</b>
            <span>{row.passed ? '通过' : '未通过'}</span>
            <small>查看请求</small>
          </summary>
          <p>期望「青梧」，实际回答「{row.reply}」</p>
          <p>{i ? '本轮「松林」可以显示在气泡里，但不能进入下一次请求。' : '完整问答应当出现在下一次请求里。'}</p>
          <ol>
            {row.request.map((m, j) => (
              <li key={j} className={m.content.includes('松林') ? 'unexpected' : ''}>
                <code>{m.role}</code> {m.content}
              </li>
            ))}
          </ol>
        </details>
      ))}
      <p className="trial-outcome">
        正常追问应有 3 条消息，断流后应有 5 条。实际为 {proof.cases.map((c) => c.request.length).join(' / ')} 条。
      </p>
      {previous && (
        <small>
          上次验证 · {previous.cases.map((c) => c.request.length).join(' / ')} 条 ·{' '}
          {passed(previous) ? '全部通过' : '有未通过项'}
          {previous.cases[1].reply !== proof.cases[1].reply && (
            <span className="trial-change">
              断流后追问的回复从「{previous.cases[1].reply}」变为「{proof.cases[1].reply}」
            </span>
          )}
        </small>
      )}
    </div>
  )
}

// Keep both surrounding pieces unchanged while the learner edits the selected lines.
function focusRange(source: string) {
  const anchor = '      list.scrollTop = list.scrollHeight\n    }\n'
  const before = source.indexOf(anchor)
  const from = before < 0 ? source.indexOf('    if (!text) answer.textContent') : before + anchor.length
  const to = source.indexOf('\n  } catch (error)', from)
  return from >= 0 && to >= from ? { prefix: source.slice(0, from), suffix: source.slice(to) } : null
}
type View = 'focus' | 'full' | 'reference'
type Props = {
  draft: StreamDraft
  start: string
  solution: string
  stored: boolean
  change: (source: string) => void
  record: (proof: Proof) => void
}
export function StreamWorkspace({ draft, start, solution, stored, change, record }: Props) {
  const remote = usePersonalRecords()
  const [view, setView] = useState<View>('focus')
  const [range, setRange] = useState(() => focusRange(draft.source))
  const [previewDoc, show] = useState<{ html: string; id: number }>()
  const [error, warn] = useState('')
  const [running, run] = useState(false)
  const [prediction, predict] = useState('')
  const [checkpoint, backup] = useState<string>()
  const [hint, setHint] = useState(0)
  const previewFrame = useRef<HTMLIFrameElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const reference = view === 'reference'
  const focus = view === 'focus' && range
  const source = reference ? solution : draft.source
  const snippet = focus ? source.slice(focus.prefix.length, -focus.suffix.length) : source
  const line = focus ? focus.prefix.split('\n').length : 1
  const proof = draft.proof
  const done = passed(proof)
  const verified = draft.previousProof && !proof ? '已改动，待复测' : '尚未验证'
  function resetPreview() {
    show(undefined)
    warn('')
  }
  function switchView(next: View) {
    if ((next === 'reference') !== reference) resetPreview()
    if (next === 'focus' && !range) setRange(focusRange(draft.source))
    setView(next)
  }
  function swap() {
    const target = checkpoint ?? start
    if (!checkpoint && !confirm('恢复起始代码？在离开本页前可以撤销这次恢复。')) return
    backup(checkpoint ? undefined : draft.source)
    change(target)
    setRange(focusRange(target))
    setView('focus')
    resetPreview()
  }
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (
        previewFrame.current &&
        e.source === previewFrame.current.contentWindow &&
        typeof e.data?.studioError === 'string'
      )
        warn(e.data.studioError.slice(0, 220))
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])
  function locate() {
    const field = editor.current
    if (!field) return
    const match = snippet.match(/^.*remember\(question, text\).*$/gm)?.at(-1)
    if (!match) return
    const offset = snippet.lastIndexOf(match)
    field.focus()
    field.setSelectionRange(offset, offset + match.length)
    field.scrollTop = Math.max(
      0,
      (snippet.slice(0, offset).split('\n').length - 5) * parseFloat(getComputedStyle(field).lineHeight),
    )
  }
  function finish(result: Proof) {
    run(false)
    record(result)
  }
  function fail(message: string) {
    run(false)
    warn(message)
  }
  function scrollToResults() {
    requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <div className="stream-lab">
      <div className="stream-goal">
        <div className="between">
          <span className="mint">对话框 / 第 3 节</span>
          <a className="quiet" href="/courses/reliable-chat/stream/#build">
            回到课节
          </a>
        </div>
        <h2>断流之后，阿橘还记得哪个代号？</h2>
        <p>第一次把代号设为「青梧」，第二次改成「松林」。第二次的回复已经显示，连接却在结束标记到来前断开。</p>
        <div className="stream-prediction">
          <span>猜猜再问代号时，阿橘会怎么答</span>
          {['青梧', '松林', '记不住'].map((name) => (
            <button
              key={name}
              aria-pressed={prediction === name}
              onClick={() => predict(prediction === name ? '' : name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="stream-columns">
        <section className="stream-editor">
          <div className="between">
            <h2>
              <CodeXml size={19} />
              写入历史
            </h2>
            <small>
              {!stored ? '浏览器未能保存，请下载备份' : reference ? '只读 · 我的代码已保留' : remote ? '个人草稿 · 查看顶部保存状态' : '自动保存在此浏览器'}
            </small>
          </div>
          <p className="stream-task">
            消息列表已组装好。先验证起始版，再修改写入条件，让中断的问答留在屏幕上，不进入下一次请求。
          </p>
          <div className="stream-tabs" role="group" aria-label="查看代码">
            <button
              aria-pressed={!!focus}
              disabled={running || (!range && !focusRange(draft.source))}
              onClick={() => switchView('focus')}
            >
              关键片段
            </button>
            <button aria-pressed={!reference && !focus} disabled={running} onClick={() => switchView('full')}>
              完整文件
            </button>
            <button aria-pressed={reference} disabled={running} onClick={() => switchView('reference')}>
              参考实现
            </button>
          </div>
          <div className="stream-code">
            <div className="between">
              <small>{reference ? '参考版' : focus ? '我的代码 · 第 ' + line + ' 行起' : '我的代码 · HTML'}</small>
              <button className="inline-link" onClick={locate}>
                定位写入位置
              </button>
            </div>
            <textarea
              key={view}
              aria-label={reference ? '参考实现源码' : focus ? '关键代码' : '网页代码'}
              ref={editor}
              spellCheck={false}
              readOnly={reference || running}
              value={snippet}
              onChange={(e) => {
                const next = focus ? focus.prefix + e.target.value + focus.suffix : e.target.value
                change(next)
                if (!focus) setRange(focusRange(next))
                resetPreview()
              }}
            />
          </div>
          {reference ? (
            <button className="inline-link" onClick={() => switchView('focus')}>
              返回我的代码
            </button>
          ) : (
            <div className="stream-hints">
              <button className="inline-link" onClick={() => setHint(hint ? 0 : 1)}>
                <Lightbulb size={16} />
                {hint ? '收起提示' : '需要提示'}
              </button>
              {hint >= 1 && <p>消息数组已经组装好了。先对照两次追问的请求，找一找多出来的那轮对话。</p>}
              {hint >= 2 && (
                <p>
                  看一下调用 <code>remember</code> 时的 <code>done</code> 和 <code>text</code>
                  。有文字就能说明这次回复正常结束了吗？
                </p>
              )}
              {hint === 3 && (
                <pre>
                  {solution
                    .slice(solution.indexOf('if (!done || !text)'), solution.indexOf('    status(done ?'))
                    .trim()}
                </pre>
              )}
              {hint > 0 && hint < 3 && (
                <button className="quiet" onClick={() => setHint(hint + 1)}>
                  {hint === 1 ? '再给一点提示' : '查看局部写法'}
                </button>
              )}
            </div>
          )}
          <div className="studio-buttons">
            <button
              className="outline"
              disabled={running || !source.trim()}
              onClick={() => {
                warn('')
                show({ html: preview(source), id: (previewDoc?.id ?? 0) + 1 })
                scrollToResults()
              }}
            >
              <Play size={15} />
              {reference ? '预览参考版' : '运行预览'}
            </button>
            {!reference && (
              <button className="quiet" disabled={running || (!checkpoint && source === start)} onClick={swap}>
                <RotateCcw size={15} />
                {checkpoint ? '撤销恢复' : '恢复起始版'}
              </button>
            )}
            <Download source={source} name={reference ? 'reference.html' : 'chat-stream.html'} label="下载 HTML" />
          </div>
        </section>
        <section className="stream-tests" ref={results}>
          <div className="between">
            <h2>
              <ListChecks size={19} />
              行为验证
            </h2>
            <small className={done ? 'mint' : ''}>
              {running ? '验证中' : proof ? (done ? '2 / 2 通过' : '未全部通过') : verified}
            </small>
          </div>
          <p>在独立预览中自动发送、断流和追问，核对回复和请求里的每条消息。</p>
          {!reference && (
            <button
              className="primary trial-action"
              disabled={!source.trim()}
              onClick={() => {
                if (running) {
                  run(false)
                  return
                }
                resetPreview()
                run(true)
                scrollToResults()
              }}
            >
              <Play size={16} />
              {running ? '停止验证' : proof || draft.previousProof ? '重新验证' : '验证我的代码'}
            </button>
          )}
          {reference && <p>参考版只供对照，验证结果始终属于你自己的代码。{!publicEdition && '交给 Codex 时也使用你自己的版本。'}</p>}
          {running && <CheckRunner source={source} finish={finish} fail={fail} />}
          {error && <p role="alert">{error}</p>}
          {previewDoc && (
            <div className="stage-window">
              <div className="stage-tab between">
                {reference ? '参考实现' : '手动预览'}
                <button onClick={resetPreview}>关闭预览</button>
              </div>
              <iframe
                ref={previewFrame}
                title="我的项目预览"
                sandbox="allow-scripts allow-forms"
                referrerPolicy="no-referrer"
                key={previewDoc.id}
                srcDoc={previewDoc.html}
              />
            </div>
          )}
          {!running && proof ? (
            <>
              <p className={done ? 'mint' : 'amber'}>
                {done ? '断流那轮留在了屏幕上，没进入下次请求。' : '展开未通过的场景，核对哪一轮进入了历史。'}
              </p>
              <Report proof={proof} previous={draft.previousProof} />
              {prediction && (
                <small>
                  你的预测 · {prediction} 当前程序 · {proof.cases[1].reply}
                </small>
              )}
            </>
          ) : (
            !running &&
            !previewDoc && (
              <ol className="trial-plan">
                <li>正常发送「青梧」后追问</li>
                <li>发送「松林」并在结束前断流，再追问</li>
              </ol>
            )
          )}
          {!running && (
            <div className="trial-next">
              <a href={blindPathFor(learningLinks.stream.question)} className={done ? 'primary' : 'inline-link'}>
                {done ? '用这次实验回答' : '闭卷练习这道题'}
                <ArrowRight size={16} />
              </a>
              <small>{done ? '先独立回答，再对照本次实验记录。' : '练习不会改变代码验证结果。'}</small>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
