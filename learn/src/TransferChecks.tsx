import { useEffect, useRef, useState } from 'react'
import { Options, Trial } from './KnowledgeChecks'
import { asyncCases, newStream, readDemo, receive, restart, runRequest } from './transferScenarios'
import samples from './transferSamples.json'

type Result = Awaited<ReturnType<typeof runRequest>>

export function AsyncCheck() {
  const [mode, select] = useState(0)
  const [result, show] = useState<Result>()
  const [busy, mark] = useState(false)
  const [failure, fail] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  function reset(i: number) {
    active.current?.abort()
    active.current = null
    select(i)
    show(undefined)
    mark(false)
    fail(false)
  }
  async function run() {
    reset(mode)
    const controller = new AbortController()
    active.current = controller
    mark(true)
    try {
      const row = await runRequest(asyncCases[mode], controller.signal)
      if (!controller.signal.aborted) show(row)
    } catch {
      if (!controller.signal.aborted) fail(true)
    } finally {
      if (!controller.signal.aborted) {
        active.current = null
        mark(false)
      }
    }
  }
  const recorded = samples.requests[mode]
  const same = result && recorded.status === result.status && recorded.writes === result.writes &&
    recorded.active === result.active
  return <Trial id="async-check" title="不再等待以后，谁还能写入？" reset={() => reset(0)}>
    <p>先导入，再显式调用。导入时不应有网络请求。选一个条件，比较 Python 本机测试记录和当前浏览器里的 TypeScript 定时任务。</p>
    <Options label="异步条件" values={[...asyncCases]} value={mode} choose={reset}/>
    <button className="primary" onClick={run} disabled={busy}>运行 TypeScript 对照</button>
    <div aria-live="polite">
      <p>Python · {recorded.status} · 提交 {recorded.writes} · 活跃 {recorded.active}</p>
      {result && <>
        <p>TypeScript · {result.status} · 提交 {result.writes} · 活跃 {result.active}</p>
        <strong>{same ? '三项一致' : '存在差异'}</strong>
        <p>{result.trace.join(' → ')}</p>
      </>}
      {failure && <p>未能完成对照，请重试。</p>}
    </div>
    <p>Python 用 create_task 调度协程，等待被取消的任务退出。超时用 asyncio.timeout，清理放在 finally。TypeScript 用 AbortController 发信号，清理定时器和监听器。两边都在提交前再次核对资格。</p>
    <small>迟到回调由样例注入。活跃数只统计这次本地工作，无法据此判断远端服务是否停算。</small>
    <details><summary>闭卷自测 · 请求已取消，回调里仍拿到了 10%，能提交吗？</summary>
      <p>不能。先撤销这一代请求的写入资格，再通知执行方停止。用提交次数为零和活跃任务归零分别证明两件事。导入零请求要在新进程中单测。</p>
    </details>
  </Trial>
}

export function AdapterCheck() {
  const [path, route] = useState(0)
  const [scenario, choose] = useState(0)
  const row = samples.tools[scenario]
  const raw = [
    ['正常回执', '正常回执', '节点返回结果'],
    ['isError = true', 'ToolException', '节点内捕获 ToolException'],
    ['CancelledError', 'CancelledError', 'NodeCancelledError'],
  ][scenario][path]
  const ts = scenario === 2 ? 'AbortError' : raw
  return <Trial id="adapter-check" title="同一份工具错误，换一层还能认出来吗？" reset={() => { route(0); choose(0) }}>
    <p>固定只读工具和空参数，先让清单损坏，再切换调用路径。比较回执、异常与最终写入。下方回放同一个本地 MCP 包的两组语言测试。</p>
    <Options label="工具条件" values={['清单可读', '清单解析失败', '回执后取消']} value={scenario} choose={choose}/>
    <Options label="调用路径" values={['SDK 直连', 'LangChain 适配器', 'LangGraph 节点']} value={path} choose={route}/>
    <div aria-live="polite">
      <strong>{row.name} · 参数 {JSON.stringify(row.args)}</strong>
      <p>Python · {raw}</p><p>TypeScript · {ts}</p>
      <p>统一结果 · {row.value.ok ? '运行依赖 ' + row.value.depsCount + '，开发依赖 ' + row.value.devDepsCount : row.value.code}</p>
      <p>业务提交 {row.writes} 次 · {row.closed ? '客户端已关闭' : '仍占用资源'}</p>
    </div>
    <p>{[
      '适配器改变了结果的封装。解包后核对字段值，工具能返回数据仍不能证明回答引用了正确条款。',
      '首个差异出现在适配器。直连返回错误标记，适配器按本例配置抛出异常。保留错误码，依赖数量未知，不能填零。',
      '工具已执行，取消发生在保存前。Python 图框架还会包装节点取消。只认一种异常名，可能把取消当成失败重试。',
    ][scenario]}</p>
    <small>Python 适配器配置 handle_tool_errors=False。这里用固定节点调用工具，不让模型选工具。<a href="/courses/research-agent/hosts/#host-check">回看宿主授权</a></small>
    <details><summary>闭卷自测 · 直连有错误码，框架只留下“失败”，先查哪里？</summary>
      <p>先固定工具、参数和根目录，对照原回执与适配器抛出的异常。再看节点有没有丢掉错误码，或把取消归为可重试错误。最终还要核对业务提交和客户端关闭。</p>
    </details>
  </Trial>
}

const modes = ['cut', 'fault', 'slow', 'normal'] as const
const states = { receiving: '等待新片段', broken: '缺少完成事件', failed: '流内错误', cancelled: '已取消', complete: '已完整提交' }
function replay(cursor: ReturnType<typeof newStream>, mode: typeof modes[number]) {
  const bytes = new TextEncoder().encode(samples.streams[mode].join(''))
  return readDemo(cursor, Array.from(bytes, byte => Uint8Array.of(byte)), mode === 'slow')
}

export function RecoveryCheck({ switching = false }: { switching?: boolean }) {
  const [cursor, update] = useState(newStream)
  const [mode, choose] = useState(0)
  const [sorted, sort] = useState(false)
  const options = ['缺 done 断开', '收到 error', '中途取消', '完整接收']
  const active = cursor.state === 'receiving'
  const history = cursor.history.filter(line => line.startsWith(cursor.room))
  const rows = [cursor.room + cursor.turn + ' · ' + (cursor.text || '尚无正文'), ...cursor.partials]
  return <Trial id={switching ? 'generation-check' : 'recovery-check'}
    title={switching ? '从 A 切到 B 再切回 A，旧回复还能写吗？' : '只收到半句话，重新请求会拼到哪里？'}
    reset={() => { update(newStream()); choose(0); sort(false) }}>
    <p>{switching ? '先让 A1 断开，切到 B，再切回 A。调换显示顺序，投递 A1 的片段和完成信号。' :
      '回放本机 FastAPI 样本，每次只解码一个字节。先看缺少 done 的半句话，再用新编号从头请求。'}</p>
    <Options label="下一次接收" values={options} value={mode} choose={choose}/>
    <div className="trial-options">
      <button className="primary" disabled={!active} onClick={() => update(replay(cursor, modes[mode]))}>接收当前样本</button>
      <button className="quiet" disabled={active || cursor.state === 'complete'} onClick={() => update(replay(restart(cursor, cursor.room), 'normal'))}>新编号重试完整流</button>
      <button className="quiet" onClick={() => update(restart(cursor, cursor.room === 'A' ? 'B' : 'A'))}>切到会话 {cursor.room === 'A' ? 'B' : 'A'}</button>
      <button className="quiet" disabled={cursor.turn === 1} onClick={() =>
        update(receive(receive(cursor, 1, 'delta', '旧回复'), 1, 'done'))}>投递 A1 迟到事件</button>
      <button className="quiet" disabled={rows.length < 2} onClick={() => sort(!sorted)}>交换显示顺序</button>
    </div>
    <div aria-live="polite">
      <strong>当前 {cursor.room}{cursor.turn} · {states[cursor.state]}</strong>
      <p>本会话完整历史 {history.length} 条 · 隔离片段 {cursor.partials.length} 条 · 拒收 {cursor.dropped} 个事件</p>
      <ul>{(sorted ? rows.reverse() : rows).map(line => <li key={line.split(' · ')[0]}>{line}</li>)}</ul>
      {history.length > 0 && <details><summary>核对下一轮可用的完整记录</summary>
        {history.map(line => <p key={line}>{line}</p>)}
      </details>}
    </div>
    <p>这里没有断点续传协议。重试使用新请求号，半句单独保留。会话名、列表位置都可能重复，回调必须核对请求代次。完成后再收到旧回执，也不能重复提交。</p>
  </Trial>
}
