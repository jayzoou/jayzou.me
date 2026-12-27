import { useState, type ReactNode } from 'react'
import { admission, compareGraph, inspectEvaluation, readAfter } from './knowledgeFixtures'

export function Options({ label, values, value, choose }: {
  label: string; values: string[]; value: number; choose: (index: number) => void
}) {
  return <div className="trial-options" role="group" aria-label={label}>
    {values.map((text, index) => <button key={text} className="quiet" aria-pressed={index === value}
      onClick={() => choose(index)}>{text}</button>)}
  </div>
}

export function Trial({ id, title, reset, children }: {
  id: string; title: string; reset: () => void; children: ReactNode
}) {
  return <section className="kb-check" id={id} aria-label={title}>
    <small>隔离模拟 · 只改本页样例</small>
    <h2>{title}</h2>
    {children}
    <button className="quiet" onClick={reset}>重置样例</button>
  </section>
}

export function GoldCheck() {
  const [fault, set] = useState(0)
  const stages = ['仅评分时读取', '查询改写', '缓存命中', '生成提示']
  const { inputs, rubric, exposed } = inspectEvaluation(stages[fault])
  return <Trial id="gold" title="回答正确，能给这次实验打分吗？" reset={() => set(0)}>
    <p>冻结问题、原文和人工评分依据（金标）。试着把评分依据提前放进一个环节。原文里也有 18 点，怎样区分正常取证和提前看到答案？</p>
    <Options label="金标出现位置" values={stages} value={fault} choose={set} />
    <div aria-live="polite">
      {inputs.map(row => <p key={row.stage}><b>{row.stage}</b> · {row.text}</p>)}
      <strong>{exposed ? '隔离失败 · ' + exposed + '读到了评分依据，本轮作废。' : '可以送评 · 作答前的三处输入均未带入评分依据。'}</strong>
    </div>
    <details><summary>闭卷想一想，去掉提示里的答案就够了吗？</summary>
      <p>{rubric}。检查每个上游输入的来源，尤其是复用的缓存。发现污染先隔离缓存，再用同一材料重跑。这里用固定标记演示，真实评测还要分开数据权限，检查改写后的泄漏。</p>
    </details>
  </Trial>
}

export function RateCheck() {
  const [kind, setKind] = useState(0)
  const [who, setWho] = useState(0)
  const [later, setLater] = useState(0)
  const [busy, setBusy] = useState(false)
  const check = admission(kind ? 'login' : 'ask', who ? 'B' : 'A', later ? 60 : 30, busy)
  return <Trial id="limits" title="第十六次提问，应该先做检索吗？"
    reset={() => { setKind(0); setWho(0); setLater(0); setBusy(false) }}>
    <p>本机示例中，A 从第 0 秒开始每秒一次，刚用完整个窗口的额度。B 没有发过请求。每次试验都从这份记录出发，切换选项不额外消耗额度。</p>
    <Options label="限流位置" values={['提问或上传', '登录入口']} value={kind} choose={setKind} />
    <Options label="发起者" values={['身份 A', '身份 B']} value={who} choose={setWho} />
    <Options label="请求时间" values={['第 30 秒', '第 60 秒']} value={later} choose={setLater} />
    {!kind && <label><input type="checkbox" checked={busy} onChange={e => setBusy(e.target.checked)} /> A 的上次任务仍在运行</label>}
    <div aria-live="polite"><p>{kind ? '登录入口共享' : '当前身份共享'} · 过去 60 秒内已用 {check.used}/{check.limit}</p>
      <strong>{check.reason ? '429 · ' + check.reason + '，不启动后续处理。' : kind ? '允许继续核验访问码。' : '允许进入重操作。'}</strong>
    </div>
    <details><summary>换一个身份为什么有时仍然被拦？</summary>
      <p>登录先按入口计数。提问和上传先验身份，再查同一身份的在途任务和额度，最后才动用模型或解析文件。第 60 秒最早一条移出窗口，额度恢复一格。多进程各自计数无法保证全局上限。</p>
    </details>
  </Trial>
}

export function RemovalCheck() {
  const [action, set] = useState(0)
  const [stale, setStale] = useState(false)
  const changes = ['保留两版', '撤销读者权限', '删除指南']
  const result = readAfter(action === 0 ? 'current' : action === 1 ? 'revoked' : 'deleted', stale)
  const list = (rows: string[]) => rows.join('、') || '不可读'
  return <Trial id="removal" title="搜索不到了，旧链接还能读吗？" reset={() => { set(0); setStale(false) }}>
    <p>另取一份已换版的指南和一份独立公告。用同一位读者检查四条读取路径。先预测哪一种操作保留原件，再切换条件。</p>
    <Options label="文件操作" values={changes} value={action} choose={set} />
    <label><input type="checkbox" checked={stale} onChange={e => setStale(e.target.checked)} /> 模拟故障，直接显示旧缓存</label>
    <div aria-live="polite">
      <p>新检索 · {list(result.search)}</p><p>旧消息 · {list(result.history)}</p>
      <p>段落直达 · {list(result.direct)}</p><p>{stale ? '缓存预览' : '缓存编号回查'} · {list(result.cache)}</p>
      {result.cache.some(id => !result.direct.includes(id)) && <p>验证失败 · 原件已不可读，预览仍在返回旧内容。</p>}
      <strong>模拟存储中仍有 {result.retained} 版指南</strong>
    </div>
    <details><summary>为什么还要查公告和缓存？</summary>
      <p>公告应该一直可查，排除整个服务失效。撤权后原件仍在，删除后应检查索引、关联消息和历史版本是否清理。缓存编号要重新核对权限和原件。已经下载的内容无法收回。</p>
    </details>
  </Trial>
}

export function GraphCheck() {
  const [merge, setMerge] = useState(0)
  const [operation, setOperation] = useState(0)
  const [append, setAppend] = useState(0)
  const actions = ['原版', '更新甲', '删除甲']
  const diff = compareGraph(!!merge, operation === 0 ? 'initial' : operation === 1 ? 'update' : 'delete', !!append)
  return <Trial id="graph-update" title="改一篇文档，哪些关系该消失？"
    reset={() => { setMerge(0); setOperation(0); setAppend(0) }}>
    <p>甲1 写着“客服工作台前端固定采样 10%，客服工作台需要登录”。乙1 写着“客服工作台需要登录，客服中台提供接口”。先试着合并相似名称，再核对提供接口的到底是谁。</p>
    <Options label="实体识别" values={['只合并明确别名', '相似就合并']} value={merge} choose={setMerge} />
    <p>甲2 只写“客服工作台固定采样 20%”。乙1 不变。更新或删除甲，比较两种增量做法。</p>
    <Options label="变更文档" values={actions} value={operation} choose={setOperation} />
    <Options label="增量策略" values={['先撤下甲的旧来源', '只追加新关系']} value={append} choose={setAppend} />
    <div aria-live="polite">
      <ul>{diff.actual.map(row => <li key={row}>{row}</li>)}</ul>
      <p>{diff.mixed ? '实体误合并 · 接口职责落到了页面上。' : '页面和接口服务分开。'}</p>
      <strong>{diff.different ? '与全量重建不一致 · 甲1 的旧来源仍在。' : '与同一合并规则下的全量重建一致。'}</strong>
      <details><summary>按当前文档全量重建，逐条对照</summary>
        <ul>{diff.rebuilt.map(row => <li key={row}>{row}</li>)}</ul>
        <p>增量只重算变更文档的事实和受影响的关系。登录要求还有乙1 支撑，不能整条删掉。全量与增量也可能一起误合并，仍要回到原句核对实体。</p>
      </details>
    </div>
  </Trial>
}
