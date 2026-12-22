import { publicEdition } from './edition'
import { useRef, useState } from 'react'
import { getError, request } from './practice/api'
import { archiveRecovered, canSaveRecords, downloadRecord, recordStatus, retry, usePersonalRecords } from './records'
import './records.css'

export function RecordStatus() {
  const remote = usePersonalRecords()
  if (publicEdition || !remote) return null
  const { warning, latest, pending } = recordStatus()
  return (
    <aside className="record-status" aria-label="个人保存">
      <span role="status">{pending.length
        ? pending.every(b => b.durable) ? '仅本浏览器暂存，尚未写入工作台' : '有内容仅在本页，请等待确认或下载'
        : latest || (canSaveRecords() ? '个人库已连接 · 旧浏览器记录仍保留' : '个人保存已暂停')}</span>
      {warning && <p>{warning}</p>}
      {pending.map(b => <div key={b.id}>
        <span>{b.key} · {b.error || (b.recovered && !b.busy ? '有待核对的改动' : '正在保存…')}</span>
        {(b.error || b.recovered || !b.durable) && <>
          <button className="quiet" onClick={() => downloadRecord('learning-pending', {
            key: b.key, target: b.target, jobs: b.jobs,
          })}>下载待提交稿</button>
          <details className="record-history"><summary>查看待提交稿</summary>
            <pre>{JSON.stringify(b.jobs.at(-1)?.value, null, 2)}</pre>
          </details>
          <button className="quiet" disabled={b.busy || !canSaveRecords()} onClick={() => retry(b.id)}>重试原操作</button>
          {b.recovered && <button className="quiet" disabled={b.busy} onClick={() => archiveRecovered(b.id)}>
            保留浏览器副本，不再重试
          </button>}
          <History recordKey={b.key} />
        </>}
      </div>)}
    </aside>
  )
}

type HistoryData = {
  versions: { revision: number; updatedAt: number; source: string }[]
  results: { draftRevision: number; kind: string; testVersion: string }[]
}

export function History({ recordKey }: { recordKey: string }) {
  const remote = usePersonalRecords()
  const sequence = useRef(0)
  const [data, set] = useState<HistoryData>()
  const [message, warn] = useState('')
  const [value, show] = useState<unknown>()
  if (publicEdition || !remote || !canSaveRecords()) return null
  const url = '/api/learning?key=' + encodeURIComponent(recordKey)
  return <details className="record-history" onToggle={e => {
    const current = ++sequence.current
    if (!e.currentTarget.open) return
    warn('')
    set(undefined)
    show(undefined)
    void request<HistoryData>(url).then(row => {
      if (sequence.current === current) set(row)
    }).catch(error => { if (sequence.current === current) warn(getError(error)) })
  }}>
    <summary>查看工作台保存版本</summary>
    {message && <p>{message}</p>}
    {data && <label>只读对照
      <select defaultValue="" onChange={e => {
        const n = e.target.value
        const current = ++sequence.current
        show(undefined)
        warn('')
        if (!n) return
        void request<{ value: unknown }>(url + '&revision=' + n)
          .then(row => { if (sequence.current === current) show(row.value) })
          .catch(error => { if (sequence.current === current) warn(getError(error)) })
      }}>
        <option value="">共 {data.versions.length} 版 · 选择查看</option>
        {data.versions.map(v => {
          const test = data.results.find(r => r.draftRevision === v.revision)
          return <option key={v.revision} value={v.revision}>v{v.revision} · {new Date(v.updatedAt).toLocaleString('zh-CN')}
            {test ? ' · ' + test.testVersion : ''}</option>
        })}
      </select>
    </label>}
    {value !== undefined && <>
      <button className="quiet" onClick={() => downloadRecord('learning-version', value)}>下载该版本</button>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </>}
  </details>
}
