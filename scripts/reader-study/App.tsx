import { useEffect, useState } from 'react'
import { allocate, limits, notebook, obstacles, protocol, record, setup } from './study.ts'
import type { Assignment, Group, Observation, Setup, Stage } from './study.ts'
import { instructions, tasks, tools, type Task } from './tasks.ts'
import { Report } from './Report.tsx'

function Clock({ phase, finish }: { phase: keyof typeof limits, finish: (result: Stage) => void }) {
  const [start] = useState(() => performance.now())
  const [remaining, setRemaining] = useState<number>(limits[phase])
  useEffect(() => {
    const timer = setInterval(() => {
      const left = limits[phase] - Math.floor((performance.now() - start) / 1000)
      if (left <= 0) finish({ end: '超时', seconds: limits[phase] })
      else setRemaining(left)
    }, 250)
    return () => clearInterval(timer)
  }, [finish, phase, start])
  function stop(end: Stage['end']) {
    const seconds = Math.max(0, Math.floor((performance.now() - start) / 1000))
    finish(seconds >= limits[phase] ? { end: '超时', seconds: limits[phase] } : { end, seconds })
  }
  return <footer>
    <strong role="timer">剩余 {Math.floor(remaining / 60)} 分 {String(remaining % 60).padStart(2, '0')} 秒</strong>
    <button onClick={() => stop('作答')}>结束作答</button>
    <button className="quiet" onClick={() => stop('退出')}>读者退出</button>
  </footer>
}

function Session({ seat, close }: { seat: Assignment, close: (row?: Observation) => void }) {
  const [started, setStarted] = useState(false)
  const [main, setMain] = useState<Stage>()
  const [ready, setReady] = useState(false)
  const [grading, setGrading] = useState(false)
  const [transfer, setTransfer] = useState<Stage | null>(null)
  const [error, setError] = useState('')
  const task = tasks[seat.task]
  const [next, answer] = task.variants[seat.variant]
  function content() {
    if (!started) return <>
      <small>主持人准备 · 暂不展示</small>
      <h2>{seat.arm} {tools[seat.arm]} · {task.title}</h2>
      <p>起点 <code>{task.start}</code></p>
      {task.lab && task.lab !== task.start && <p>实验 <code>{task.lab}</code></p>}
      <p>{instructions[seat.arm]}</p>
      {seat.arm === 'A+' && <aside>先把下列公开资料放进新对话的输入框，留给读者自行提问。<p>{task.context}</p></aside>}
      <p>只展示下一屏。主任务 8 分钟，含阅读、复制与等待。记录首次卡点、求助与手动补充次数。</p>
      <button onClick={() => setStarted(true)}>出示主任务并计时</button>
    </>
    if (!main) return <>
      <small>01 主任务 · 8 分钟</small>
      <h2>{task.title}</h2><p className="question">{task.prompt}</p><aside>{instructions[seat.arm]}</aside>
      <Clock phase="main" finish={setMain}/>
    </>
    if (!transfer && main.end !== '退出') return ready ? <>
      <small>02 独立作答 · 2 分钟</small>
      <h2>换个条件试试</h2><p className="question">{next}</p>
      <Clock phase="transfer" finish={setTransfer}/>
    </> : <>
      <small>主任务已结束</small><h2>请关闭实验、问答和所有资料</h2>
      <p>接下来请独立完成一道新题。不给提示，结束后再核对答案。</p>
      <button onClick={() => setReady(true)}>出示新题并计时</button>{' '}
      <button className="quiet" onClick={() => setTransfer({ end: '退出', seconds: 0 })}>不再继续</button>
    </>
    if (!grading) return <>
      <small>本次作答已结束</small><h2>谢谢参与</h2>
      <p>请将屏幕交还主持人。下一屏包含评分依据。</p>
      <button onClick={() => setGrading(true)}>主持人核对</button>
    </>
    const canPass = main.end === '作答'
    return <form onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const result = record.safeParse({
        ...seat, consent: true, main, transfer, checks: [data.has('first'), data.has('second'), data.has('third')],
        hint: data.get('hint') === '有', transferHint: data.get('transferHint') === '有', copies: Number(data.get('copies')),
        obstacle: data.get('obstacle'), cost: data.get('cost') === '' ? null : Number(data.get('cost')),
      })
      if (result.success) close(result.data)
      else setError('记录不完整，请检查评分和用量。')
    }}>
      <small>主持人核对 · {seat.arm} 组 · {task.title} · {seat.variant}卷</small>
      <h2>只勾选完整做到的项目</h2>
      <p>主任务{main.end} · {main.seconds} 秒 {transfer ? '新题' + transfer.end + ' · ' + transfer.seconds + ' 秒' : '新题未开始'}</p>
      <label><input name="first" type="checkbox" disabled={!canPass}/>{task.checks[0]}</label>
      <label><input name="second" type="checkbox" disabled={!canPass}/>{task.checks[1]}</label>
      {transfer && <label><input name="third" type="checkbox" disabled={transfer.end !== '作答'}/>新题 {answer}</label>}
      <div className="fields">
        <label>主任务得到主持人提示<select name="hint" defaultValue="" required><option value="" disabled>请选择</option><option>无</option><option>有</option></select></label>
        {transfer && <label>新题提示或查阅材料<select name="transferHint" defaultValue="" required><option value="" disabled>请选择</option><option>无</option><option>有</option></select></label>}
      </div>
      <div className="fields">
        <label>首次卡点<select name="obstacle" defaultValue="" required>
          <option value="" disabled>请选择</option>{obstacles.map(o => <option key={o}>{o}</option>)}
        </select></label>
        <label>手动补充次数<input name="copies" type="number" min="0" max="999" required/></label>
        <label>可核实费用（元）<input name="cost" type="number" min="0" max="100000" step="any" placeholder="未知留空"/></label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button>保存匿名记录</button>
    </form>
  }
  return <section>{content()}<div className="end">
    <button className="link" onClick={() => {
      if (window.confirm('撤回同意将舍弃本次记录。中途放弃请用「读者退出」。')) close()
    }}>撤回同意，不保留记录</button>
  </div></section>
}

function exportFile(config: Setup, rows: Observation[]) {
  const data = notebook.parse({ protocol, setup: config, rows })
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.download = 'aju-study-' + config.build + '-' + config.models + '-' + config.round + '.json'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function App() {
  const [task, setTask] = useState<Task>('rag')
  const [config, setConfig] = useState<Setup>()
  const [seat, setSeat] = useState<Assignment>()
  const [rows, setRows] = useState<Observation[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!rows.length && !seat) return
    function warn(e: BeforeUnloadEvent) { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [rows, seat])

  async function restore(file: File) {
    setLoading(true)
    try {
      if (file.size > 4000000) throw Error()
      const batch = notebook.parse(JSON.parse(await file.text()))
      setConfig(batch.setup)
      setRows(batch.rows)
      setTask(batch.rows.at(-1)?.task ?? 'rag')
      setError('')
    } catch {
      setError('未导入。请检查文件版本、字段、同意记录和分组顺序。')
    } finally {
      setLoading(false)
    }
  }
  if (seat) return <Session seat={seat} close={row => {
    if (row) setRows([...rows, row])
    else if (!rows.length) setConfig(undefined)
    setSeat(undefined)
    window.scrollTo(0, 0)
  }}/>
  return <>
    <header>
      <small>阿橘 / 首次使用观察 · V1</small>
      <h1>读者能独立解决问题吗？</h1>
      <p>只在本页内存中记录。关闭前请导出，重新打开后可继续同一批观察。</p>
    </header>
    <nav aria-label="选择任务">{(Object.keys(tasks) as Task[]).map(t =>
      <button key={t} aria-pressed={t === task} onClick={() => setTask(t)}>{tasks[t].title}</button>)}</nav>
    <section>
      <h2>开始一次观察</h2>
      <form autoComplete="off" onSubmit={e => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        if (!data.has('consent')) return
        setConfig(config ?? setup.parse({
          build: Number(data.get('build')), models: Number(data.get('models')),
          generation: data.get('generation'), round: Number(data.get('round')),
        }))
        const group: Group = { task, device: data.get('device') === '手机' ? '手机' : '电脑',
          experience: data.get('experience') === '有经验' ? '有经验' : '初次接触' }
        setSeat(allocate(rows, group))
        setError('')
        window.scrollTo(0, 0)
      }}>
        {config ? <aside>构建 {config.build} 模型组合 {config.models} 生成{config.generation} 第 {config.round} 轮</aside>
          : <><p>先在主持手册登记版本，下面只填对应数字编号。同一份文件使用相同配置。</p>
            <div className="fields">{[['build', '构建编号'], ['models', '模型组合编号'], ['round', '复测轮次']].map(([name,label]) =>
              <label key={name}>{label}<input name={name} type="number" min="1" max="9999" required/></label>)}
              <label>阿橘生成<select name="generation" defaultValue="" required><option value="" disabled>请选择</option><option>可用</option><option>关闭</option><option>故障</option></select></label>
            </div></>}
        <div className="fields">
          <label>相关经验<select name="experience" defaultValue="" required><option value="" disabled>请选择</option><option>初次接触</option><option>有经验</option></select></label>
          <label>设备<select name="device" defaultValue="" required><option value="" disabled>请选择</option><option>电脑</option><option>手机</option></select></label>
        </div>
        <label><input name="consent" type="checkbox" required/>读者首次参加，已同意匿名记录，可随时退出或撤回。</label>
        <footer><button disabled={loading || rows.length >= 5000}>随机分组</button>
          {!config && <label className="file">继续已有观察<input type="file" accept=".json" aria-label="导入匿名记录" disabled={loading}
            onChange={e => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = '' }}/></label>}
          {config && <button type="button" className="quiet" onClick={() => exportFile(config, rows)}>导出全部记录（{rows.length}）</button>}
        </footer>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
    <Report key={task} task={task} rows={rows} config={config}/>
  </>
}
