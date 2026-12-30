import { useState } from 'react'
import { sameGroup, summarize, type Observation, type Setup } from './study.ts'
import { arms, tools, tasks, type Task } from './tasks.ts'

function Results({ task, rows }: { task: Task, rows: Observation[] }) {
  const results = arms(task).map(arm => ({ arm, stats: summarize(rows.filter(r => r.arm === arm)) }))
  return <div className="scroll">
    <table>
      <thead><tr><th>使用方式</th><th>主任务正确</th><th>独立完成</th><th>提示后完成</th><th>独立迁移</th>
        <th>退出 / 超时</th><th>秒数</th><th>补充次数</th><th>每次成功</th></tr></thead>
      <tbody>{results.map(({ arm: a, stats: s }) => {
        return <tr key={a}>
          <th>{a} {tools[a]}</th>
          {!s.n ? <td colSpan={8}>待验证</td> : <>
            {[s.main, s.independent, s.prompted, s.transfer].map((count, i) => <td key={i}>{count}/{s.n}</td>)}
            <td>{s.exits} / {s.timeouts}</td>
            <td>{s.seconds} / {s.passedSeconds ?? '—'}</td><td>{s.copies} / {s.passedCopies ?? '—'}</td>
            <td>{!s.independent ? '—' : s.unitCost === null ? '未知' : '¥' + Number(s.unitCost.toPrecision(6))}</td>
          </>}
        </tr>
      })}</tbody>
    </table>
    {results.map(({ arm: a, stats: s }) => {
      return s.n > 0 && <aside key={a}><b>{a} 首次卡点</b> {s.obstacles}
        <br/><b>未独立完成样例</b> {s.failures || '无'}</aside>
    })}
  </div>
}

export function Report({ task, rows, config }: { task: Task, rows: Observation[], config?: Setup }) {
  const [variant, setVariant] = useState('全部')
  const visible = rows.filter(r => r.task === task && (variant === '全部' || variant === r.variant))
  const groups = visible.filter((g, i) => visible.findIndex(r => sameGroup(r, g)) === i)
  return <section className="report">
    <small>观察报告 / {tasks[task].title} · {visible.length ? '待复核' : '待验证'}</small>
    <h2>关掉资料后，还能做对新题吗？</h2>
    <p>独立完成要求主任务和新题全对，且全程无提示。独立迁移只看新题。退出和超时均计入分母。</p>
    {config && <p>构建 {config.build} 模型组合 {config.models} 生成{config.generation} 第 {config.round} 轮</p>}
    {rows.length > 0 && <footer>
      <label>题本 <select value={variant} onChange={e => setVariant(e.target.value)}>
        <option>全部</option><option>甲</option><option>乙</option></select></label>
      <button className="quiet" onClick={() => window.print()}>打印当前报告</button>
    </footer>}
    {!visible.length && <Results task={task} rows={[]}/>}
    {groups.map(g => <div key={g.device + g.experience}>
      <h3>{g.device} · {g.experience} · {variant}卷</h3>
      <Results task={task} rows={visible.filter(r => sameGroup(g, r))}/>
    </div>)}
    <p className="notes">秒数和补充次数依次列全部尝试、独立完成者的中位数。每次成功费用含失败和退出成本。缺少账单时记未知，无独立完成时不计算。</p>
    <aside><strong>当前决定</strong> {tasks[task].decision} 跨轮次核对 A、B 两组后再决定是否扩大。</aside>
  </section>
}
