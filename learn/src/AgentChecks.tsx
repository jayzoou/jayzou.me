import { useState } from 'react'
import { Options, Trial } from './KnowledgeChecks'
import { limits, nextCall, proposals, readPage, receipts, responses, targets, type Retry } from './researchChecks'

function Trace({ result }: { result: ReturnType<typeof nextCall> | ReturnType<typeof readPage> }) {
  return <div aria-live="polite">
    <ol>{result.trace.map((line, i) => <li key={i}>{line}</li>)}</ol>
    <strong>{result.code} · 新增请求 {result.calls} 次{'sources' in result && ' · 可引用来源 ' + result.sources + ' 条'}</strong>
    <p>{result.why}</p>
  </div>
}

export function LoopCheck() {
  const [receipt, setReceipt] = useState(0)
  const [proposal, setProposal] = useState(0)
  const [budget, setBudget] = useState(0)
  const [retried, setRetried] = useState(false)
  const [show, reveal] = useState(false)
  function reset() {
    setReceipt(0)
    setProposal(0)
    setBudget(0)
    setRetried(false)
    reveal(false)
  }
  return <Trial id="loop-check" title="换了调用编号，应该再读一次吗？" reset={reset}>
    <p>任务已请求 A 的第一版，编号 c1。假设模型接下来想用 c2 调用工具。先预测允许发出几次新请求，再看程序停在哪一步。</p>
    <b>上一轮回执</b>
    <Options label="上一轮回执" values={receipts.map(r => r.label)} value={receipt}
      choose={i => { setReceipt(i); setRetried(false); reveal(false) }} />
    <b>模型打算做什么</b>
    <Options label="模型提议" values={proposals.map(p => p.label)} value={proposal}
      choose={i => { setProposal(i); setRetried(false); reveal(false) }} />
    {!receipts[receipt].ok && proposal === 0 &&
      <label><input type="checkbox" checked={retried} onChange={e => { setRetried(e.target.checked); reveal(false) }} /> 此前已重试过一次</label>}
    <p>本例最多 3 步，累计用量停止线为 2,000 token，总时限 5 秒。单次工具超时与整项任务超时分开判断。</p>
    <Options label="任务状态" values={limits.map(l => l.label)} value={budget}
      choose={i => { setBudget(i); reveal(false) }} />
    <button className="primary" onClick={() => reveal(true)}>核对执行顺序</button>
    {show && <Trace result={nextCall(receipts[receipt], proposals[proposal], limits[budget], retried)} />}
    <details><summary>闭卷复述 · 谁决定下一步，谁能叫停？</summary>
      <p>模型提出动作，应用校验权限和预算，工具回传对应编号的结果。回填缺失先修消息，动作重复可复用已有证据。请保留一条能证明程序没有再次调用工具的记录。</p>
    </details>
  </Trial>
}

const retries: { label: string; value: Retry }[] = [
  { label: '再试成功', value: 'success' }, { label: '再次超时', value: 'timeout' },
  { label: '重试前撤权', value: 'revoked' }, { label: '重试前取消', value: 'cancel' },
]

export function AccessCheck() {
  const [target, setTarget] = useState(0)
  const [response, setResponse] = useState(0)
  const [retry, setRetry] = useState<Retry>('none')
  const result = readPage(targets[target], responses[response], retry)
  return <Trial id="access-check" title="一页能读，下一页就能读吗？" reset={() => {
    setTarget(0); setResponse(0); setRetry('none')
  }}>
    <p>这次只批准 <code>{targets[0].path}</code>。试着换成同一站点的另一页，再让原页返回跳转。两次各发出了几次请求？</p>
    <Options label="拟读页面" values={targets.map(t => t.label)} value={target}
      choose={i => { setTarget(i); setRetry('none') }} />
    <p>拟读 · {targets[target].path}</p>
    {target === 0 && <>
      <b>原页的模拟响应</b>
      <Options label="原页响应" values={responses.map(r => r.label)} value={response}
        choose={i => { setResponse(i); setRetry('none') }} />
    </>}
    <Trace result={result} />
    {result.code === 'TIMEOUT' && <div className="trial-options" role="group" aria-label="有限重试">
      {retries.map(r => <button key={r.value} className="quiet" onClick={() => setRetry(r.value)}>{r.label}</button>)}
    </div>}
    <details><summary>闭卷复述 · 哪些结果能进报告？</summary>
      <p>访问权限、响应成功和提取到可读正文要逐层核对。空壳、错误页和半份材料都不能证明功能不存在。回到上面的两份文档，检查哪一页仍有原句可以引用。</p>
    </details>
    <small>本例没有网络请求。只读超时允许手动再试一次，前提是上一请求已经停止，任务仍有预算。这里的操作不会改变上方的历史回放。</small>
  </Trial>
}
