import { publicEdition } from '../edition'
import { sessionData } from '../edition'
import { questionPath } from '../retrievalPaths'
import { TaskPractice } from '../PracticeScope'
import { practiceLink } from '../rag'
import { blindPathFor, learningLinks } from '../../../shared/ai/learningLinks'
import { TaskReading } from '../ReadingLink'
import {exercises} from './foundationTasks'
import {rankTask} from './rankTask'
import { RagWorkspace, type RagResult } from './RagWorkspace'
import { replayFile, task } from './ragTask'
import { StudioSteps } from './StudioSteps'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, CodeXml, FolderPlus, Play, RotateCcw, Upload } from 'lucide-react'
import { href, projectFor, studioIds } from '../course'
import { Download } from '../Build'
import { personal } from '../practice/api'
import { History } from '../RecordStatus'
import { readRecord, writeRecord, hasSaved, usePersonalRecords } from '../records'
import { StreamWorkspace } from './StreamWorkspace'
import { streamKey, type StreamDraft } from './streamTrial'
import { lesson, lessons, preview, isOriginalStreamStarter } from './material'
import { Plans } from './Plans'
import { Handoff } from './Handoff'
import { ContinueLesson } from './ContinueLesson'
import { guideKey } from '../progress'
import '../practice/practice.css'
import './studio.css'

const guideBridge = `<script>
addEventListener('message',e=>{
 if(e.source!==parent||typeof e.data?.guide!=='string')return
 if(typeof restoreGuide==='function')restoreGuide(e.data.guide)
 else if(document.querySelector('#guide'))document.querySelector('#guide').value=e.data.guide
})
</script>`
type Draft = StreamDraft & {
  ragResult?: RagResult
  seen?: boolean
  document: string
  source: string
  goal: string
  name: string
  done: number[]
  verified: boolean
}

function initial(id: string): Draft {
  const built = lesson(id)
  return id === 'own'
    ? { document: '', source: '', goal: '', name: 'my-project', done: [], verified: false }
    : { document: built.document, source: built.start, goal: built.goal, name: built.slug, done: [], verified: false }
}
const storageKey = (id: string) => (id === 'stream' ? streamKey : 'jay.studio.v1.' + id)

export function Studio() {
  const remote = usePersonalRecords()
  const [invalid, rejectTask] = useState(false)
  const [id, select] = useState('start')
  const [draft, write] = useState<Draft>(() => initial('start'))
  const [stored, store] = useState(true)

  const [run, render] = useState<{ html: string; n: number }>()
  const [report, log] = useState('')

  const [busy, wait] = useState(false)

  const [guide, setGuide] = useState('')
  const [carry, setCarry] = useState(true)
  const [consent, allow] = useState(false)
  const [reference, showReference] = useState(false)
  const [ready, setReady] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const code = useRef<HTMLTextAreaElement>(null)
  const built = lesson(id)
  const own = id === 'own'
  const ranking = id === rankTask.slug
  const exercise=exercises.find(t=>t.slug===id)
  const diagnose = !!exercise || ranking || id === task.slug

  const source = reference ? built.solution : draft.source
  const checks = built.steps
  const builtIn = source === built.start || source === built.solution
  const library = lessons.some((u) => u.id === id && 'version' in u)
  const useGuide = library && !!guide && carry && (builtIn || consent)
  function switchTo(next: string) {
    select(next)
    setCarry(true)
    allow(false)
    try {
      setGuide(sessionData.getItem(guideKey)?.slice(0, 4000) ?? '')
    } catch {
      setGuide('')
    }
    const seed = initial(next)
    const saved = { ...seed, ...readRecord(storageKey(next), seed) }
    // Only upgrade the previous untouched starter. Never replace a modified draft.
    if (next === 'stream' && !hasSaved(storageKey(next)) && !saved.proof && isOriginalStreamStarter(saved.source)) saved.source = seed.source
    write(saved)
    showReference(false)
    render(undefined)
    log('')
    store(true)
  }
  useEffect(() => {
    const param = new URLSearchParams(location.search).get('lesson')
    if (param !== null && param !== 'own' && !studioIds.has(param)) {
      rejectTask(true)
      return
    }
    switchTo(param ?? 'start')
    setReady(true)
    function message(e: MessageEvent) {
      if (!frame.current || e.source !== frame.current.contentWindow) return
      if (typeof e.data?.studioError === 'string') log('运行错误 · ' + e.data.studioError.slice(0, 240))
      else if (e.data?.studioReady === true)
        log((previous) =>
          previous.startsWith('运行错误')
            ? previous
            : e.data.empty
              ? '页面已加载，暂时没有可见内容。'
              : '预览已加载，请按目标检查实际行为。',
        )
    }
    window.addEventListener('message', message)
    return () => window.removeEventListener('message', message)
  }, [])
  function update(patch: Partial<Draft>) {
    const next = { ...draft, ...patch }
    if ('source' in patch || 'document' in patch || 'goal' in patch) {
      next.verified = false
      allow(false)
      next.previousProof = draft.proof ?? draft.previousProof
      next.proof = undefined
      if (run) {
        render(undefined)
        log('内容已改动，请重新运行。')
      }
    }
    write(next)
    const event = patch.proof || patch.ragResult ? 'automatic' : 'verified' in patch ? 'manual' : undefined
    store(writeRecord(storageKey(id), next, event))
  }
  function loadCode(source: string) {
    if (draft.source.trim() && draft.source !== built.start && !confirm('替换编辑器里的代码？可以先下载当前版本。'))
      return
    update({ source })
    code.current?.focus()
  }
  if (invalid) return <p role="alert">没有找到指定实作。<a href="/projects/">重新选择实作</a></p>
  const sourceLesson = lessons.find((u) => u.id === id)
  return (
    <div className="studio">
      <header className="studio-head">
        <div>
          <div className="kicker">
            <i className="signal" />
            动手实验
          </div>
          <h1>项目实作</h1>
        </div>
        <div className="studio-pick">
          <select
            value={id}
            aria-label="选择文档示例"
            disabled={busy}
            onChange={(e) => {
              const next = e.target.value
              if (!stored && !confirm('当前草稿未能保存，仍要切换吗？')) return
              switchTo(next)
              history.replaceState(null, '', '/projects/?lesson=' + next)
            }}
          >
            <option value="own">导入自己的文档</option>
            {exercises.map(t=><option key={t.slug} value={t.slug}>{t.heading}</option>)}
            <option value={rankTask.slug}>知识库 · 融合排序与超时回退</option>
            <option value={task.slug}>知识库 · RAG 故障定位</option>
            {lessons.map((u) => (
              <option key={u.id} value={u.id}>
                {projectFor(u.id).short} · {u.title}
              </option>
            ))}
          </select>
          {ready && !own && !publicEdition && personal() && (
            <a className="inline-link" href="#codex">
              <FolderPlus size={16} />
              交给 Codex
            </a>
          )}
          {!own && (
            <a href="/projects/?lesson=own" className="outline">
              <Upload size={15} />
              导入文档
            </a>
          )}
        </div>
      </header>
      {ready && !own && <nav className="lesson-actions" aria-label="实作延伸">
        <a className="inline-link" href={'/practice/?subject=&task=' + id}>本实作的闭卷练习与复习</a>
        <TaskReading task={id} />
      </nav>}
      {ready && !own && <TaskPractice task={id} primary={exercise?.practice ?? (ranking ? questionPath(true)
        : id === task.slug ? practiceLink : id === 'stream' ? blindPathFor(learningLinks.stream.question) : undefined)} />}
      {ready && !own && <History key={id} recordKey={storageKey(id)} />}
      {!own && !diagnose && <StudioSteps code preview />}
      {own ? (
        <Plans busy={busy} wait={wait} store={store} stored={stored} />
      ) : diagnose ? (
        <RagWorkspace key={'work-'+id} exercise={exercise} ranking={ranking}
          source={draft.source}
          result={draft.ragResult}
          stored={stored}
          seen={!!draft.seen}
          change={update}
          running={wait}
        />
      ) : id === 'stream' ? (
        <div inert={busy}>
          <StreamWorkspace
            draft={draft}
            stored={stored}
            start={built.start}
            solution={built.solution}
            change={(source) => update({ source })}
            record={(proof) => update({ proof })}
          />
        </div>
      ) : (
        <div className="studio-grid" inert={busy}>
          <aside>
            <div className="between">
              <span className="mint">
                <BookOpen size={16} /> 课节任务
              </span>
              {sourceLesson && (
                <a className="quiet" href={href(sourceLesson.id) + '#build'}>
                  回到课程 <ArrowUpRight size={15} />
                </a>
              )}
            </div>
            <h2>{sourceLesson?.title}</h2>
            <p>{draft.goal}</p>
            <ContinueLesson key={id} id={id} source={source} apply={(value) => update({ source: value })} />
            {library && guide && (
              <div className="guide-pick">
                <h2>预览资料</h2>
                <label>
                  <input
                    type="checkbox"
                    checked={!!useGuide}
                    onChange={(e) => {
                      setCarry(e.target.checked)
                      if (!builtIn) allow(e.target.checked)
                      render(undefined)
                      log('')
                    }}
                  />
                  沿用本标签页的课程指南
                </label>
                <p>
                  {useGuide ? '运行时载入，下载和交接仍使用示例资料。' : '使用本节示例。只向信任的代码提供课程资料。'}
                </p>
              </div>
            )}
            {checks.length > 0 && (
              <div className="build-checks">
                <small>
                  已完成 {draft.done.length} / {checks.length} 步
                </small>
                {checks.map((line, i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={draft.done.includes(i)}
                      onChange={(e) =>
                        update({ done: e.target.checked ? [...draft.done, i] : draft.done.filter((v) => v !== i) })
                      }
                    />
                    {line}
                  </label>
                ))}
              </div>
            )}
            <details>
              <summary>查看参考实现</summary>
              <pre>{built.solution}</pre>
              <button
                className="inline-link"
                onClick={() => {
                  showReference(true)
                  render(undefined)
                  log('')
                  code.current?.focus()
                }}
              >
                载入本节成品
              </button>
            </details>
          </aside>
          <div className="studio-work">
            <div className="between">
              <h2>
                <CodeXml size={19} /> {reference ? '本节成品 · 只读' : '我的代码'}
              </h2>
              <small>{!stored ? '未能保存草稿，请先复制并核对其他窗口' : remote ? '个人草稿 · 查看顶部保存状态' : '草稿留在此浏览器'}</small>
            </div>
            {reference && (
              <button
                className="inline-link"
                onClick={() => {
                  showReference(false)
                  render(undefined)
                  log('')
                }}
              >
                返回我的代码
              </button>
            )}
            <textarea
              className="source-editor"
              readOnly={reference}
              ref={code}
              value={source}
              onChange={(e) => update({ source: e.target.value })}
              aria-label="网页代码"
              placeholder="输入单页 HTML，可包含 CSS 与 JavaScript"
              spellCheck={false}
              maxLength={300000}
            />

            <div className="studio-buttons">
              <button
                className="primary"
                disabled={!source.trim()}
                onClick={() => {
                  log('载入中…')
                  render({ html: preview(source) + (useGuide ? guideBridge : ''), n: (run?.n ?? 0) + 1 })
                }}
              >
                <Play size={16} />
                运行预览
              </button>
              <button className="quiet" disabled={reference} onClick={() => loadCode(initial(id).source)}>
                <RotateCcw size={15} />
                从本节起点开始
              </button>
              {source && <Download source={source} name={draft.name + '.html'} label="下载 HTML" />}
            </div>
            <div className="stage-window">
              <div className="stage-tab">
                <span>
                  <i />
                  <i />
                  <i />
                </span>
                运行结果
              </div>
              {run ? (
                <iframe
                  key={run.n}
                  ref={frame}
                  onLoad={(e) => {
                    if (useGuide) e.currentTarget.contentWindow?.postMessage({ guide }, '*')
                  }}
                  title="我的项目预览"
                  sandbox="allow-scripts allow-forms"
                  referrerPolicy="no-referrer"
                  srcDoc={run.html}
                />
              ) : (
                <p>点「运行预览」试试你的改动。仅在隔离窗口中运行本地网页代码。</p>
              )}
            </div>
            <p role="status">{report}</p>
            {!reference && (
              <label className="confirm-check">
                <input
                  type="checkbox"
                  disabled={!draft.verified && (!run || report !== '预览已加载，请按目标检查实际行为。')}
                  checked={draft.verified}
                  onChange={(e) => update({ verified: e.target.checked })}
                />
                我已按目标验证当前版本
              </label>
            )}
          </div>
        </div>
      )}
      {ready && !own && (
        <Handoff
          key={id}
          initialMode={diagnose ? 'scaffold' : 'build'}
          id={id}
          materials={{ name: draft.name, goal: draft.goal, document: draft.document, source: diagnose ? replayFile(draft.source,ranking,exercise) : draft.source }}
          rename={(name) => update({ name })}
          busy={busy}
          wait={wait}
        />
      )}
    </div>
  )
}
