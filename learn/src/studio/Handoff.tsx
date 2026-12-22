import { publicEdition } from '../edition'
import { readRecord, writeRecord } from '../records'
import { History } from '../RecordStatus'
import { useState } from 'react'
import { ArrowUpRight, Copy, FolderPlus } from 'lucide-react'
import { request, getError, personal } from '../practice/api'

type Materials = { name: string; goal: string; document: string; source: string }
type Task = { path: string; prompt: string; folder: string; material: string }
type State = { mode: string; task?: Task; mine?: string; assistant?: string; evidence?: string }

export function Handoff({
  initialMode = 'build',
  id,
  materials,
  rename,
  busy,
  wait,
}: {
  initialMode?: 'build' | 'scaffold'
  id: string
  materials: Materials
  rename: (name: string) => void
  busy: boolean
  wait: (flag: boolean) => void
}) {
  const key = 'jay.project.v2.' + id
  const [state, set] = useState<State>(() => readRecord(key, { mode: initialMode }))
  const [error, warn] = useState('')
  const [saved, store] = useState(true)
  const [copied, copy] = useState(false)
  const { task, mode } = state
  const { name, document, source, goal } = materials
  const material = JSON.stringify({ ...materials, mode })
  const dirty = task && task.material !== material
  const validName = /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,47}$/u.test(name)
  const disabled = busy || !goal.trim() || !document.trim() || !validName
  function update(patch: Partial<State>) {
    const next = { ...state, ...patch }
    set(next)
    store(writeRecord(key, next))
    copy(false)
  }
  async function prepare(resume?: string) {
    wait(true)
    warn('')
    try {
      const result = await request<Task>('/api/projects', 'POST', { ...materials, mode, resume })
      update({ task: { ...result, material } })
    } catch (e) {
      warn(getError(e))
    } finally {
      wait(false)
    }
  }
  return (
    <section className="handoff" id="codex" aria-busy={busy}>
      <h2>
        <FolderPlus size={19} />
        {publicEdition ? '实作复盘' : '在本机用 Codex 实现项目'}
      </h2>
      {!publicEdition && personal() ? (
        <>
          <p>先核对目标和材料，移除密钥和私人信息。准备项目只会在本机写入文件，打开 Codex 后由你确认发送。</p>
          <div className="studio-buttons">
            <label>
              新项目名称
              <input maxLength={48} disabled={busy} value={name} onChange={(e) => rename(e.target.value)} />
            </label>
            <label>
              希望 Codex 做什么
              <select disabled={busy} value={mode} onChange={(e) => update({ mode: e.target.value })}>
                <option value="build">完整实现并验证</option>
                <option value="scaffold">只搭骨架，核心逻辑留给我</option>
                <option value="review">只检查我的实现</option>
              </select>
            </label>
          </div>
          {!validName && <p role="alert">名称请用文字、数字、短横线或下划线，以文字或数字开头。</p>}
          <details>
            <summary>检查即将交给 Codex 的材料</summary>
            <h3>实现目标</h3>
            <pre>{goal}</pre>
            <h3>文档</h3>
            <pre>{document}</pre>
            {source && (
              <>
                <h3>网页草稿</h3>
                <pre>{source}</pre>
              </>
            )}
          </details>
          {(!document.trim() || !goal.trim()) && <p>请先选好任务，填写文档和实现目标。</p>}
          {task && (
            <div className="open-task">
              <p className="mint">上次项目 · {task.path}</p>
              {dirty && (
                <p className="amber">
                  当前材料或任务方式有变化。继续上次项目会沿用上次的材料。更新时会在原目录另存一份，保留已有代码。
                </p>
              )}
              <p>{task.prompt}</p>
              <div className="studio-buttons">
                <a
                  className="primary"
                  href={
                    'codex://new?path=' + encodeURIComponent(task.path) + '&prompt=' + encodeURIComponent(task.prompt)
                  }
                >
                  继续上次项目 <ArrowUpRight size={16} />
                </a>
                <button
                  className="quiet"
                  onClick={() =>
                    navigator.clipboard
                      .writeText('项目目录 ' + task.path + '\n' + task.prompt)
                      .then(() => copy(true))
                      .catch(() => warn('请手动复制上方任务。'))
                  }
                >
                  <Copy size={15} />
                  {copied ? '已复制' : '复制任务'}
                </button>
                {dirty && (
                  <button className="outline" disabled={disabled} onClick={() => prepare(task.path)}>
                    在原项目更新材料
                  </button>
                )}
              </div>
            </div>
          )}
          <button className="outline prepare-local" disabled={disabled} onClick={() => prepare()}>
            <FolderPlus size={15} />
            {task ? '新建独立项目' : '在本机准备项目'}
          </button>
          {busy && <small role="status">正在准备…</small>}
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <p>{publicEdition ? '写下你改了什么、如何复测，以及仍需核对的结果。请勿填写密钥或私人路径。' : '个人版可直接准备本机目录。在静态站可先下载代码。'}</p>
      )}
      <details>
        <summary>记录实现和复测结果</summary>
        <label>
          我做的修改和复测结果
          <textarea
            disabled={busy}
            rows={3}
            maxLength={4000}
            value={state.mine ?? ''}
            onChange={(e) => update({ mine: e.target.value })}
          />
        </label>
        <label>
          {publicEdition ? '借助工具完成的部分' : 'Codex 完成的部分'}
          <textarea
            disabled={busy}
            rows={2}
            maxLength={4000}
            value={state.assistant ?? ''}
            onChange={(e) => update({ assistant: e.target.value })}
          />
        </label>
        <label>
          {publicEdition ? '可公开的证据或结论' : '证据链接或文件位置'}
          <input
            disabled={busy}
            maxLength={2000}
            value={state.evidence ?? ''}
            onChange={(e) => update({ evidence: e.target.value })}
          />
        </label>
      </details>
      <History recordKey={key} />
      {!saved && <p role="alert">浏览器无法保存本次记录，请复制项目路径和必要信息。</p>}
    </section>
  )
}
