import { publicEdition } from '../edition'
import { StudioSteps } from './StudioSteps'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, FileText, FolderOpen, Play, Plus } from 'lucide-react'
import { boardPath, documentKey } from '../practice/plan'
import { MarkdownContent } from '../practice/MarkdownContent'
import { Download } from '../Build'
import { getError, personal, request } from '../practice/api'
import { readRecord as read, writeRecord, recordKeys, personalRecords, usePersonalRecords } from '../records'
import { History } from '../RecordStatus'
import { compose, preview, isNodeBlock, isNodeCode } from './material'
import { parsePlan, webExample, excerpt, environments, type Environment, type Example } from './plan'
import { Handoff } from './Handoff'
import './plans.css'

type DocumentDraft = {
  id: string
  file: string
  document: string
  name: string
  source: string
  done: number[]
  verified: boolean
  goal?: string
  sections?: number[]
  excluded?: number[]
  edits?: Record<number, string>
  env?: Environment
  active?: number
}
const prefix = 'jay.plan.v2.'
const recent = 'jay.studio.lastDocument'
function makeDraft(file = '', document = ''): DocumentDraft {
  const name = (file.split('/').pop() ?? '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^[-_]+/, '')
    .slice(0, 48)
  return { id: crypto.randomUUID(), file, document, name: name || 'my-project', source: '', done: [], verified: false }
}
const label = (d: DocumentDraft) =>
  d.file || d.document.match(/^#\s+(.+)/m)?.[1]?.slice(0, 64) || d.document.trim().slice(0, 30) || d.name
function restore() {
  const last = read(recent, '')
  const prior = last && read<DocumentDraft | null>(prefix + last, null)
  if (prior) return prior
  const legacy = read<Partial<DocumentDraft>>('jay.studio.v1.own', {})
  return { ...makeDraft(), ...legacy }
}
function index() {
  const list: { id: string; title: string }[] = []
  try {
    for (const k of recordKeys(prefix)) {
      const d = read<DocumentDraft | null>(k, null)
      if (d) list.push({ id: d.id, title: label(d) })
    }
  } catch {
    /* storage is optional */
  }
  return list
}
const fileLabel = (b: Example) =>
  b.path ||
  (b.language === 'text' && /[├└]──/.test(b.code)
    ? '目录结构'
    : b.language === 'bash'
      ? '终端命令 · 第 ' + (b.start + 1) + ' 行'
      : '片段 ' + (b.index + 1) + ' · ' + (b.language || '文本'))
type Props = { busy: boolean; wait: (flag: boolean) => void; store: (ok: boolean) => void; stored: boolean }
export function Plans({ busy, wait, store, stored }: Props) {
  const remote = usePersonalRecords()
  const [draft, set] = useState(restore)
  const [list, setList] = useState(index)
  const [plans, setPlans] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, warn] = useState('')
  const [original, open] = useState(!draft.document)
  const [run, render] = useState<{ html: string; n: number }>()
  const [report, log] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)
  const plan = useMemo(() => parsePlan(draft.document), [draft.document])
  const env = draft.env ?? plan.env
  const ids = draft.sections ?? plan.recommended
  const selected = plan.blocks.filter((b) => ids.includes(b.section))
  const files = selected.filter((b) => !draft.excluded?.includes(b.index))
  const web = files.filter(webExample)
  const edits = draft.edits ?? {}
  const active = files.find((b) => b.index === draft.active) ?? files.find((b) => b.path) ?? files[0]
  const goal =
    draft.goal ??
    (ids.join() === plan.recommended.join()
      ? plan.goal
      : plan.sections
          .filter((s) => ids.includes(s.index))
          .map((s) => s.title)
          .join('\n')
          .slice(0, 3800))
  const node = isNodeCode(draft.source)
  const full = ids.length === plan.sections.length && files.length === plan.blocks.length && !Object.keys(edits).length
  const documentText = full ? draft.document : excerpt(plan, ids, files, edits)
  const materials = { name: draft.name, document: documentText, goal, source: env === 'web' ? draft.source : '' }
  const body = draft.document.trim()
  function resetPreview() {
    render(undefined)
    log('')
  }
  function save(next: DocumentDraft, manual = false) {
    set(next)
    const ok = writeRecord(prefix + next.id, next, manual ? 'manual' : undefined)
    if (read(recent, '') !== next.id) writeRecord(recent, next.id)
    store(ok)
    if (ok) setList((rows) => [{ id: next.id, title: label(next) }, ...rows.filter((r) => r.id !== next.id)])
  }
  function change(patch: Partial<DocumentDraft>) {
    const invalid =
      'document' in patch ||
      'source' in patch ||
      'sections' in patch ||
      'env' in patch ||
      'edits' in patch ||
      'excluded' in patch
    if (invalid) resetPreview()
    save({ ...draft, ...patch, ...(invalid ? { verified: false } : {}) }, 'verified' in patch)
  }
  function switchDraft(next: DocumentDraft) {
    if (!stored && !confirm('草稿未能保存，仍要切换吗？')) return
    warn('')
    resetPreview()
    if (read(prefix + next.id, null)) {
      set(next)
      if (read(recent, '') !== next.id) writeRecord(recent, next.id)
    } else save(next)
    open(!next.document)
    history.replaceState(null, '', '/projects/?lesson=own&doc=' + encodeURIComponent(next.id))
  }
  function load(file: string, text: string) {
    if (!text.trim() || text.includes('\0') || text.length > 300000) {
      warn('请选择 300 KB 以内的 Markdown、HTML 或纯文本。')
      return
    }
    const prior = index()
      .filter((r) => !file || r.title === file)
      .map((r) => read<DocumentDraft | null>(prefix + r.id, null))
      .find((d) => d?.document === text)
    switchDraft(prior ?? makeDraft(file, text))
  }
  async function selectPlan(file: string) {
    if (publicEdition || !file) return
    setLoading(true)
    try {
      load(file, (await request<{ document: string }>('/api/plans?file=' + encodeURIComponent(file))).document)
    } catch (e) {
      warn(getError(e))
    } finally {
      setLoading(false)
    }
  }
  // Open the URL once, without reopening it on subsequent edits.
  const initial = useRef({ draft, save, load })
  useEffect(() => {
    const { draft, save, load } = initial.current
    let live = true
    const params = new URLSearchParams(location.search)
    const id = params.get('doc')
    const d = id ? read<DocumentDraft | null>(prefix + id, null) : null
    if (d) {
      set(d)
      open(!d.document)
      if (!personalRecords()) writeRecord(recent, d.id)
    } else if (!personalRecords() && !read(recent, '') && (draft.document || draft.source || draft.goal)) save(draft)
    if (!publicEdition && personal()) {
      const file = params.get('plan')
      if (file) setLoading(true)
      void request<{ names: string[] }>('/api/plans')
        .then(async ({ names }) => {
          if (!live) return
          setPlans(names)
          if (file && names.includes(file)) {
            const data = await request<{ document: string }>('/api/plans?file=' + encodeURIComponent(file))
            if (live) load(file, data.document)
          } else if (file) warn('此学习计划未找到，可从本机打开文件。')
        })
        .catch((e) => {
          if (live) warn(getError(e))
        })
        .finally(() => {
          if (live) setLoading(false)
        })
    }
    function message(e: MessageEvent) {
      if (!frame.current || e.source !== frame.current.contentWindow) return
      if (typeof e.data?.studioError === 'string') log('运行错误 · ' + e.data.studioError.slice(0, 240))
      else if (e.data?.studioReady) log((old) => (old.startsWith('运行错误') ? old : '预览已加载，请核对实际行为。'))
    }
    window.addEventListener('message', message)
    return () => {
      live = false
      window.removeEventListener('message', message)
    }
  }, [])
  function choose(ids: number[]) {
    const sections = ids.slice().sort((a, b) => a - b)
    change({ sections, active: undefined })
  }
  function loadWeb(items: Example[]) {
    const source = compose(items.map((b) => ({ ...b, code: edits[b.index] ?? b.code })))
    if (draft.source && draft.source !== source && !confirm('将所选示例载入网页编辑器？当前网页草稿会被替换。')) return
    change({ source, env: 'web' })
  }
  const checks = plan.checks
  const day = documentKey(draft.file)
  return (
    <>
      <div inert={busy || loading} className="plan-library">
        {publicEdition && <p className="node-notice">选择的文档会作为草稿保存在本浏览器。请先去除密钥和个人信息，只运行你信任的代码。</p>}
        <div className="plan-tools">
          <a className="inline-link" href={boardPath(day)}>{day && day + ' '}计划与专项复习</a>
          <label className="file-label">
            <FolderOpen size={17} />
            打开文件
            <input
              type="file"
              accept=".md,.markdown,.html,.txt"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                if (file.size > 300000) {
                  warn('文档需小于 300 KB。')
                  return
                }
                try {
                  load(file.name, await file.text())
                } catch {
                  warn('读取失败，请重新选择文件。')
                }
              }}
            />
          </label>
          {!publicEdition && plans.length > 0 && (
            <label className="plan-select">
              学习计划
              <select
                aria-label="我的学习计划"
                value={plans.includes(draft.file) ? draft.file : ''}
                onChange={(e) => void selectPlan(e.target.value)}
              >
                <option value="">我的学习计划 · {plans.length} 份</option>
                {plans.map((file) => (
                  <option key={file}>{file}</option>
                ))}
              </select>
            </label>
          )}
          <label className="plan-select">
            我的草稿
            <select
              aria-label="切换文档草稿"
              value={draft.id}
              onChange={(e) => {
                const value = read<DocumentDraft | null>(prefix + e.target.value, null)
                if (value) switchDraft(value)
              }}
            >
              {!list.some((r) => r.id === draft.id) && <option value={draft.id}>当前文档</option>}
              {list.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.id === draft.id ? '当前 · ' : ''}
                  {r.title}
                  {list.some((other) => other.title === r.title && other.id !== r.id) ? ' · ' + r.id.slice(0, 5) : ''}
                </option>
              ))}
            </select>
          </label>
          <button className="inline-link" onClick={() => switchDraft(makeDraft())}>
            <Plus size={15} />
            新建草稿
          </button>
          <small className={stored ? '' : 'amber'}>
            {stored ? remote ? '个人文档 · 查看顶部保存状态' : '草稿按文档保存在此浏览器' : '未能保存，请先复制草稿并核对其他窗口'}
          </small>
        </div>
        {error && <p role="alert">{error}</p>}
        {loading && <p role="status">正在读取学习计划…</p>}
        {!body && <p>打开学习计划，或把 Markdown、HTML 粘贴到下方。再次打开同一份文件可以继续上次的练习。</p>}
        {body && (
          <div className="plan-heading">
            <div>
              <div className="mint">
                本次任务 · {ids.join() === plan.recommended.join() ? plan.label : '自选 ' + ids.length + ' 个章节'}
              </div>
              <h2>{plan.title || draft.file || '我的文档'}</h2>
            </div>
            <select aria-label="运行环境" value={env} onChange={(e) => change({ env: e.target.value as Environment })}>
              {Object.entries(environments).map(([key, v]) => (
                <option value={key} key={key}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}
        <details className="original" open={original} onToggle={(e) => open(e.currentTarget.open)}>
          <summary>{body ? '查看或编辑完整原文' : '文档正文'}</summary>
          {draft.file && <small>编辑原文将另存为一份草稿，原文件和原有进度保持不变。</small>}
          <textarea
            aria-label="文档正文"
            rows={10}
            maxLength={300000}
            placeholder="在这里粘贴文档…"
            value={draft.document}
            onPaste={(e) => {
              const field = e.currentTarget
              if (field.value && field.selectionStart === 0 && field.selectionEnd === field.value.length) {
                e.preventDefault()
                load('', e.clipboardData.getData('text/plain'))
              }
            }}
            onChange={(e) => {
              const document = e.target.value
              if (
                draft.file ||
                Object.keys(edits).length ||
                draft.done.length ||
                draft.source ||
                draft.goal !== undefined
              ) {
                switchDraft(makeDraft('', document))
                open(true)
                return
              }
              if (
                draft.document &&
                document.length > 50 &&
                Math.abs(document.length - draft.document.length) > 20 &&
                !document.includes(draft.document) &&
                !draft.document.includes(document)
              ) {
                switchDraft(makeDraft('', document))
                open(true)
                return
              }
              change({
                document,
                sections: undefined,
                excluded: [],
                active: undefined,
                done: [],
                edits: {},
                goal: undefined,
                env: undefined,
              })
            }}
          />
        </details>
      </div>
      <History key={draft.id} recordKey={prefix + draft.id} />
      {body && <StudioSteps code={env !== 'read' && Boolean(active || env === 'web')} preview={env === 'web'} />}
      {body && (
        <div className="studio-grid plan-grid" inert={busy || loading}>
          <aside>
            {selected.length > 0 && (
              <>
                <h2>本次材料 · {files.length} 项</h2>
                <div className="plan-files">
                  {selected
                    .slice()
                    .sort((a, b) => Number(!!b.path) - Number(!!a.path))
                    .map((b) => (
                      <div key={b.index}>
                        <input
                          type="checkbox"
                          aria-label={'包含 ' + fileLabel(b)}
                          checked={files.includes(b)}
                          onChange={(e) =>
                            change({
                              excluded: e.target.checked
                                ? (draft.excluded ?? []).filter((i) => i !== b.index)
                                : [...(draft.excluded ?? []), b.index],
                            })
                          }
                        />
                        <button
                          className={b === active ? 'mint' : ''}
                          disabled={!files.includes(b)}
                          onClick={() => change({ active: b.index })}
                        >
                          {fileLabel(b)}
                          {edits[b.index] !== undefined ? ' · 已改' : ''}
                        </button>
                      </div>
                    ))}
                </div>
              </>
            )}
            <div className="between">
              <h2>选择章节</h2>
              <small>
                {ids.length} / {plan.sections.length}
              </small>
            </div>
            <div className="studio-buttons">
              <button className="inline-link" onClick={() => choose(plan.recommended)}>
                推荐组合
              </button>
              <button className="quiet" onClick={() => choose(plan.sections.map((s) => s.index))}>
                全选
              </button>
              <button className="quiet" onClick={() => choose([])}>
                清空选择
              </button>
            </div>
            <div className="plan-sections">
              {plan.sections.map((s) => (
                <label className={ids.includes(s.index) ? 'chosen' : ''} key={s.index}>
                  <input
                    type="checkbox"
                    checked={ids.includes(s.index)}
                    onChange={(e) => choose(e.target.checked ? [...ids, s.index] : ids.filter((i) => i !== s.index))}
                  />
                  <span>{s.title}</span>
                </label>
              ))}
            </div>
            {checks.length > 0 && (
              <details className="build-checks">
                <summary>
                  任务清单 · {draft.done.length} / {checks.length}
                </summary>
                {checks.map((c, i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={draft.done.includes(i)}
                      onChange={(e) =>
                        change({ done: e.target.checked ? [...draft.done, i] : draft.done.filter((n) => n !== i) })
                      }
                    />
                    {c}
                  </label>
                ))}
              </details>
            )}
          </aside>
          <section className="studio-work">
            <div className="between">
              <h2>
                <FileText size={18} />
                {environments[env]}
              </h2>
              {!publicEdition && env !== 'read' && env !== 'web' && (
                <a href="#codex" className="inline-link">
                  交给 Codex <ChevronRight size={14} />
                </a>
              )}
            </div>
            {env === 'web' && plan.blocks.some(isNodeBlock) && (
              <p className="node-notice">检测到 Node.js 代码，需在本机终端运行。网页预览会跳过这些代码块。</p>
            )}
            {env === 'node' && <p>在本机终端运行。先核对环境变量和依赖，再按任务要求测试。</p>}
            {env === 'next' && (
              <p>在项目根目录安装依赖并启动开发服务。核对页面、组件和接口的相对路径，再按文档测试请求与响应。</p>
            )}
            {env === 'local' && (
              <p>
                {plan.needsServer
                  ? '本例还依赖本地服务或模块。联调需要先启动文档中的服务，单独查看网页片段可切换到「网页预览」。'
                  : '这份示例需要本机工具或依赖。先核对准备步骤和目标文件，再在本机操作。'}
              </p>
            )}
            {env !== 'read' && env !== 'web' && (
              <div className="plan-env">
                {plan.deps.length > 0 && <p>依赖 · {plan.deps.slice(0, 12).join('、')}</p>}
                {plan.envKeys.length > 0 && <p>本机环境变量 · {plan.envKeys.join('、')}。请在本机配置值。</p>}
                {plan.lines.find((line) => /Node\.js\s+\d+/.test(line)) && (
                  <p>
                    文档环境 ·{' '}
                    {plan.lines.find((line) => /Node\.js\s+\d+/.test(line))?.match(/Node\.js\s+\d+(?:\.\d+)*/)?.[0]}
                  </p>
                )}
              </div>
            )}
            {env !== 'read' && env !== 'web' && active && (
              <div className="studio-buttons">
                <Download
                  label="下载当前文件"
                  name={active.path.split('/').pop() || 'example.' + (active.language || 'txt')}
                  source={edits[active.index] ?? active.code}
                />
                {active.path &&
                  /^[\w./-]+\.[cm]?js$/.test(active.path) &&
                  env === 'node' &&
                  /node:readline|process\.argv/.test(active.code) && (
                    <small>
                      下载后在文件所在目录运行 <code>node {active.path.split('/').pop()}</code>
                    </small>
                  )}
              </div>
            )}
            <label>
              实现目标与验收条件
              <textarea rows={4} maxLength={4000} value={goal} onChange={(e) => change({ goal: e.target.value })} />
            </label>
            {ids.length === 0 && <p className="amber">请先选择本次要学的章节。</p>}
            {env === 'read' && (
              <div className="plan-reading">
                <MarkdownContent>{documentText}</MarkdownContent>
              </div>
            )}
            {env !== 'read' && env !== 'web' && active && (
              <>
                <div className="between">
                  <strong>{fileLabel(active)}</strong>
                  <small>
                    第 {active.start + 1} 行 · {active.language}
                  </small>
                </div>
                <textarea
                  className="source-editor"
                  aria-label="示例代码"
                  spellCheck={false}
                  value={edits[active.index] ?? active.code}
                  maxLength={300000}
                  onChange={(e) => change({ edits: { ...edits, [active.index]: e.target.value } })}
                />
              </>
            )}
            {env === 'web' && (
              <>
                <div className="snippet-actions">
                  {web.map((b) => (
                    <button className="outline" key={b.index} onClick={() => loadWeb([b])}>
                      载入 {b.index + 1} · {b.language}
                    </button>
                  ))}
                  {web.length > 1 && (
                    <button className="inline-link" onClick={() => loadWeb(web)}>
                      合并网页示例
                    </button>
                  )}
                </div>
                <textarea
                  aria-label="网页代码"
                  className="source-editor"
                  maxLength={300000}
                  value={draft.source}
                  spellCheck={false}
                  onChange={(e) => change({ source: e.target.value })}
                />
                {node && <p className="node-notice">请切换到 Node.js，在本机终端运行。</p>}
                <div className="studio-buttons">
                  <button
                    className="primary"
                    disabled={node || !draft.source.trim()}
                    onClick={() => {
                      log('载入中…')
                      render({ html: preview(draft.source), n: (run?.n ?? 0) + 1 })
                    }}
                  >
                    <Play size={16} />
                    运行预览
                  </button>
                  {draft.source && <Download name={draft.name + '.html'} source={draft.source} label="下载 HTML" />}
                </div>
                {run && (
                  <div className="stage-window">
                    <iframe
                      key={run.n}
                      title="我的项目预览"
                      sandbox="allow-scripts allow-forms"
                      referrerPolicy="no-referrer"
                      ref={frame}
                      srcDoc={run.html}
                    />
                  </div>
                )}
                <p role="status">{report}</p>
                <label>
                  <input
                    type="checkbox"
                    checked={draft.verified}
                    disabled={!draft.verified && (!run || !report.startsWith('预览已加载'))}
                    onChange={(e) => change({ verified: e.target.checked })}
                  />
                  我已按目标验证当前版本
                </label>
              </>
            )}
            {env !== 'read' && (
              <details>
                <summary>查看所选章节与材料</summary>
                <pre>{documentText}</pre>
              </details>
            )}
          </section>
        </div>
      )}
      {body && (
        <Handoff
          key={draft.id}
          id={draft.id}
          materials={materials}
          rename={(name) => change({ name })}
          busy={busy}
          wait={wait}
        />
      )}
    </>
  )
}
