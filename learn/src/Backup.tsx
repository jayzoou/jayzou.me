import { publicEdition } from './edition'
import { useEffect, useState } from 'react'
import { overview, pack, scan, verify } from './browserBackup'
import './backup.css'

export function Backup() {
  const [state, set] = useState<ReturnType<typeof scan>>()
  const [include, select] = useState(false)
  const [status, show] = useState('')
  const [busy, wait] = useState(false)
  useEffect(() => { set(scan()) }, [])
  const summary = overview(state?.entries ?? [])
  const sessions = state?.entries.filter(row => row.storage === 'session').length ?? 0
  const total = (state?.entries.length ?? 0) - (include ? 0 : sessions)
  async function download() {
    if (!state) return
    wait(true)
    try {
      const fresh = scan()
      if (JSON.stringify(state) !== JSON.stringify(fresh)) {
        set(fresh)
        show('记录有变化，请核对更新后的清单再导出。')
        return
      }
      const text = await pack(fresh, include)
      await verify(text)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
      link.download = 'jay-learning-browser-' + location.hostname + '-' + location.port + '-' + crypto.randomUUID() + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      show('已请求下载。请在下方选择保存的文件，确认可以回读。')
    } catch { show('导出未完成，请保留原标签页并检查浏览器权限。') }
    finally { wait(false) }
  }
  async function check(file: File) {
    wait(true)
    try {
      const result = await verify(await file.text())
      show('回读校验通过 · ' + result.origin + ' · ' + result.count + ' 条' + (result.partial ? ' · 原来源有存储未能读取' : ''))
    } catch { show('无法校验。请检查文件格式或重新导出，原记录没有改动。') }
    finally { wait(false) }
  }
  return <section className="backup-page">
    <div className="kicker">本机数据 · 只读</div>
    <h1>备份学习记录</h1>
    <p>只读取当前浏览器在这个地址保存的学习记录。{publicEdition
      ? '仅导出公开版记录。备份可供留存和校验，当前页面不提供导入恢复。'
      : '不同端口需分别导出。个人数据库和磁盘项目另行备份。'}</p>
    <section>
      <h2>{state?.origin ?? '正在检查存储'}</h2>
      {!!state?.unavailable.length && <p role="alert">部分存储无法读取或正在变化，导出可能不完整。请保留原记录并重新检查。</p>}
      {state && !state.entries.length && !state.unavailable.length && <p>此来源未发现已知的学习记录。</p>}
      {Array.from(summary.counts, ([label, count]) =>
        <p className="between" key={label}><span>{label}</span><strong>{count} 条</strong></p>)}
      {!!summary.attempts && <small>答题记录内含 {summary.attempts} 次练习。</small>}
      {!!summary.malformed && <p className="amber">{summary.malformed} 条格式异常，导出保留原值。</p>}
      <p>其他标签页的草稿无法从这里读取。请先在原页面保留未保存的输入。</p>
      {!!sessions && <label><input type="checkbox" checked={include} onChange={e => select(e.target.checked)}/>包含当前标签页的 {sessions} 条临时记录</label>}
      <p>文件可能含答案、代码、文档和本机路径。请存放在私人目录，不要公开分享。</p>
      <div className="actions">
        <button className="primary" disabled={!total || busy} onClick={download}>导出 {total} 条记录</button>
        <button className="quiet" disabled={busy} onClick={() => { set(scan()); show('') }}>重新检查</button>
      </div>
    </section>
    <section>
      <h2>验证备份</h2>
      <p>在内存中回读文件并核对校验值，不上传、不写入浏览器。</p>
      <input type="file" aria-label="选择备份文件" accept=".json" disabled={busy} onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void check(file)
      }}/>
    </section>
    <p role="status" className="mint">{status}</p>
  </section>
}
