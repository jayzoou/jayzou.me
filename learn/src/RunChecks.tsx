import { useReducer, useState } from 'react'
import { Options, Trial } from './KnowledgeChecks'
import { channels, hostTrace, initialRace, race, saved, scopes, simulateRun, workflows } from './runScenarios'

export function CheckpointCheck() {
  const [state, dispatch] = useReducer(race, initialRace())
  return <Trial id="checkpoint-check" title="甲还在等结果，乙能接手吗？" reset={() => dispatch({ type: 'reset' })}>
    <p>独立样例中，A 已保存，读 B 的 b2 已获准。两台执行器都想接手。让甲领取，等五秒再让乙领取，最后把甲的回执交回来。</p>
    <p>此处模拟五秒租约。每领取一次，剩余尝试次数就减一，重启不退还。原项目用版本条件提交，这里额外推演租约。即使只收下一份结果，工具仍可能读了两次。带副作用的工具还要单独防重。</p>
    {(['甲', '乙'] as const).map(worker => {
      const ticket = state.tickets[worker]
      return <div key={worker} className="trial-options">
        <button className="quiet" onClick={() => dispatch({ type: 'claim', worker })}>{worker}领取</button>
        <button className="quiet" onClick={() => dispatch({ type: 'commit', worker })}>{worker}交回结果</button>
        <small>{ticket ? 'v' + ticket.revision + ' · 到期 ' + ticket.until + ' 秒' : '尚未领取'}</small>
      </div>
    })}
    <div className="trial-options">
      <button className="quiet" onClick={() => dispatch({ type: 'tick' })}>前进 5 秒</button>
      <button className="quiet" onClick={() => dispatch({ type: 'cancel' })}>保存取消</button>
    </div>
    <div aria-live="polite">
      <strong>第 {state.now} 秒 · v{state.revision} · 已用 {state.used}/6 次</strong>
      <p>证据 A 保留 · {state.outcome === '取消' ? '已取消，无 B' : state.outcome ? 'B 仅一份，来自' + state.outcome : '尚未保存 B'}</p>
      <ol>{state.log.map((message, i) => <li key={i}>{message}</li>)}</ol>
    </div>
  </Trial>
}

export function HostCheck() {
  const [job, select] = useState(0)
  const [scope, permit] = useState(0)
  const [channel, redirect] = useState(0)
  const result = hostTrace(job, scope, channel)
  return <Trial id="host-check" title="装了工具，就该启动整套盘点吗？" reset={() => {
    select(0); permit(0); redirect(0)
  }}>
    <p>按本例的仓库盘点 Skill 选择流程。把盘点换成解释，再试只列候选。保持同一套 MCP 工具，观察哪些请求真的会发出。</p>
    <Options label="任务意图" values={workflows} value={job} choose={select}/>
    <Options label="本次授权" values={scopes} value={scope} choose={permit}/>
    <Options label="诊断流向" values={channels} value={channel} choose={redirect}/>
    <div aria-live="polite">
      <strong>{result.skill ? '触发盘点 Skill' : '不触发盘点 Skill'} · {result.status}</strong>
      <p>模拟工具调用 {result.calls.length} 次 · {result.calls.join(' → ') || '未调用'}</p>
      {result.blocked.length > 0 && <p>权限拦截 · {result.blocked.join('、')}，不能据此断言候选为零。</p>}
      {result.stdout.length > 0 && <>
        <p>stdout · 工具列表响应节选</p>
        {result.stdout.map(line => <div key={line}><samp>{line}</samp></div>)}
        <p>stderr · {result.stderr.join(' ') || '空'}</p>
      </>}
      <p>{result.status === '协议流污染' ? '第一行不是协议消息。示例客户端在分发工具前停止。把日志移到 stderr 再试。'
        : 'Skill 描述工作步骤，宿主决定是否采用、检查授权并通过客户端调用。服务端仍要限制目录和参数。能列出工具不等于有权执行。'}</p>
    </div>
    <small>固定任务匹配与简化协议帧。本页不启动本机进程，也不读取你的仓库。</small>
  </Trial>
}

export function ReplayCheck() {
  const [step, seek] = useState(saved.step)
  const [current, show] = useState<ReturnType<typeof simulateRun>>()
  const run = current ?? saved
  const visible = run.results.slice(0, step)
  const final = step === run.step
  function rewind() {
    show(undefined)
    seek(0)
  }
  function execute(missing: boolean) {
    const id = 'sim-' + crypto.getRandomValues(new Uint32Array(2)).join('-')
    const next = simulateRun(id, missing)
    show(next)
    seek(next.step)
  }
  return <Trial id="replay-check" title="回到原报告，和再跑一次有什么区别？" reset={() => {
    show(undefined); seek(saved.step)
  }}>
    <p>单独对照双页样本 T02。先从头回放，再让 B 变成空壳执行一次。检查任务号、第一个调用和报告里还能引用哪些来源。</p>
    <div className="trial-options">
      <button className="quiet" onClick={rewind}>从头回放原记录</button>
      <button className="quiet" disabled={!!current || final} onClick={() => seek(step + 1)}>回放下一步</button>
      <button className="quiet" onClick={() => execute(false)}>模拟新执行 · 两页可读</button>
      <button className="quiet" onClick={() => execute(true)}>模拟新执行 · B 空壳</button>
    </div>
    <div aria-live="polite">
      <strong>{current ? '模拟新执行' : '历史回放'} · {run.id}</strong>
      <p>{current ? '新任务' : '原任务'}已用 {run.step}/6 步 · 本轮新增模拟调用 {current ? visible.length : 0} 次 · 新耗步骤 {current ? step : 0}</p>
      <ol>
        <li>事件 1 · 开始</li>
        {visible.map((row, index) => <li key={row.id}>
          事件 {2 * index + 2} / {2 * index + 3} · {row.name} · 调用 {row.id} → {row.ref ? '证据 ' + row.ref : row.code}
        </li>)}
        {final && <li>事件 6 · {current ? '新模拟报告' : '历史报告'} · {run.lines.length} 条发现</li>}
      </ol>
      {final && run.lines.map(line => <p key={line.text}>{line.text} [{run.results[line.ref - 1].ref}]</p>)}
    </div>
    <small>原记录沿用事件顺序，任务编号已替换，调用号与证据号显示前八位。新执行使用固定材料和新编号。真实执行还需重新核准权限、读取来源和记录实际用量。这里不联网，不调用模型。</small>
  </Trial>
}
