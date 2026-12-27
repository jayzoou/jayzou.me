import { useContext, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick } from '../Lab'
import s from './ReleaseLab.module.css'

const plans = ['删除 A 文件', '保留 A 文件'] as const
const sample = '明天发版前，请保留我写的这段话。'

function Tab({ keep, reset }: { keep: boolean; reset: () => void }) {
  const [published, publish] = useState(false)
  const [fresh, reopen] = useState(false)
  const [loaded, load] = useState(false)
  const [text, edit] = useState(sample)
  const [backup, save] = useState<string>()
  const [log, setLog] = useState<string[]>([])
  const version = fresh ? 'B' : 'A'
  const file = 'preview.' + version + '.js'
  const missing = published && !fresh && !keep && !loaded
  const record = (note: string) => setLog(old => [...old.slice(-3), note])

  function preview() {
    if (loaded) record('复用 ' + file + '，没有新请求。')
    else if (missing) record('GET /' + file + ' → 404，预览打不开。')
    else {
      load(true)
      record('GET /' + file + ' → 200，打开了 ' + version + ' 版预览。')
    }
  }
  function refresh() {
    reopen(true)
    load(false)
    edit('')
    record('重开后读到 B 版入口，原页面的内存已清空。')
  }

  return <>
    <div className={s.path}>
      <div>线上入口<b>{published ? 'B' : 'A'}</b></div>
      <div>这个标签页<b>{version}</b></div>
      <div>线上文件<b>{published ? keep ? 'A、B' : 'B' : 'A'}</b></div>
    </div>
    <div className={s.tab}>
      <label>未发送的草稿
        <textarea rows={2} maxLength={240} value={text} onChange={e => edit(e.currentTarget.value)} />
      </label>
      <small>本页引用 {file} · {loaded ? '已加载' : '尚未加载'}</small>
      {loaded && <div className={s.preview}>{version} 版预览 · {text || '草稿为空'}</div>}
    </div>
    <div className="br-row">
      <button disabled={published} onClick={() => { publish(true); record('已发布 B，打开的标签页仍是 A。') }}>发布 B</button>
      <button className="br-action" onClick={preview}>打开预览</button>
    </div>
    <div className={s.log} role="log" aria-label="发布记录">
      {log.length ? log.map((line, i) => <div key={i}>{line}</div>) : '试试先发布 B，再打开预览。'}
    </div>
    <div className="br-row">
      <button onClick={() => { save(text); record('已把当前草稿复制到示例页面外。') }} disabled={!text}>暂存草稿</button>
      <button disabled={!published || fresh} onClick={refresh}>重开示例</button>
      <button onClick={() => { edit(backup ?? ''); record('已恢复暂存的草稿。') }} disabled={!fresh || !backup || !!text}>恢复草稿</button>
      <button onClick={reset}>从 A 重来</button>
    </div>
    <small>重开会清空示例里的输入。暂存只在这轮推演里有效，切换策略或重来会清空暂存。</small>
  </>
}

export function ReleaseLab() {
  const [plan, choose] = useState<typeof plans[number]>('删除 A 文件')
  const [round, reset] = useState(0)
  if (useContext(lessonMode) === 'read') return null
  return <Lab title="让旧标签页跨过一次发布" kind="发布推演 · 不请求服务器">
    <Pick label="发布策略" options={plans} value={plan} onPick={choose} />
    <Tab key={plan + round} keep={plan === '保留 A 文件'} reset={() => reset(n => n + 1)} />
  </Lab>
}
