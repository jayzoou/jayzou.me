import { ArrowRight, RefreshCw } from 'lucide-react'
import { type LabProps } from '../../../panorama/PanoramaLesson'
import { DataInspector, ExecutionTimeline, ScenarioSwitch } from '../../../panorama/LabControls'
import { protocols, failures, topics, difficulties, levels, outputCases, finishes, type SdkExperiment } from '../../../../../shared/ai/sdkState'
import { protocolRun, gradeRun, toolRun, sessionRun, criteria, points } from '../../../../../shared/ai/sdkLab'
import styles from './Sdk.module.css'

type Props = LabProps<SdkExperiment>
type Panel = { e: SdkExperiment; set: (patch: Partial<SdkExperiment>) => void; paused: boolean }
function Select<T extends string>({ title, value, options, choose }: {
  title: string; value: T; options: readonly T[]; choose: (value: T) => void
}) {
  return <label>{title}<select value={value} onChange={event => {
    const item = options.find(v => v === event.target.value)
    if (item) choose(item)
  }}>{options.map(item => <option key={item}>{item}</option>)}</select></label>
}
function Protocol({ e, set, paused }: Panel) {
  const run = protocolRun(e)
  const failed = e.failure !== '正常'
  const direct = e.protocol === '直接接 useChat'
  return <>
    <div className={styles.row}>
      <ScenarioSwitch label="消息协议" choices={protocols} value={e.protocol} onChange={protocol => set({
        protocol, failure: '正常', frame: Math.max(2, e.frame),
      })}/>
      {!direct && <Select title="模拟结果" options={failures} value={e.failure} choose={failure => set({
        failure, frame: failure === '正常' ? 5 : failure === '主动停止' || failure === '断流' ? 3 : 0,
      })}/>}
    </div>
    <DataInspector items={[
      ['模型 → 服务端', <code>{run.upstream ? JSON.stringify(run.upstream) : '—'}</code>],
      ['服务端 → 浏览器 · HTTP ' + run.http, <code>{run.received ? JSON.stringify(run.received) : run.state}</code>],
      ['聊天气泡 · ' + run.state, run.bubble || '暂无文字'],
    ]}/>
    {!failed && !direct && <ExecutionTimeline steps={['发出请求','角色帧','你好','青','梧','结束']} index={e.frame}
      paused={paused} change={frame => set({ frame })}/>}
    {direct && <small>浏览器收到了 choices，useChat 等的是带 type 的 UI 事件。切到「SDK 转换」再看。</small>}
    {failed && <small>{run.state} · {e.failure === '重做失败' ? '还原重做前的消息快照。' : '没有新增成功的问答。'}</small>}
  </>
}

function ToolCallViewer({ e, set, paused }: Panel) {
  const run = toolRun(e)
  const error = run.issues.length > 0
  const phase = run.step
  return <>
    <div className={styles.fields}>
      <Select title="主题" value={e.topic} options={topics} choose={topic => set({ topic, phase: 3 })}/>
      <Select title="难度" value={e.difficulty} options={difficulties} choose={difficulty => set({ difficulty, phase: 3 })}/>
      <label>数量<select value={e.count} onChange={event => set({ count: Number(event.target.value), phase: 3 })}>
        {[1,2,3,4,5,6,7,8,9,10].map(v => <option key={v}>{v}</option>)}</select></label>
      <button onClick={() => set({ topic:'engineering', difficulty:'hard', count:1, phase:3 })}>试试零命中</button>
      <button onClick={() => set({ difficulty:'expert', phase:1 })}>试试非法参数</button>
    </div>
    <DataInspector items={[
      ['第 1 次模型调用 · 参数', <code>{JSON.stringify(run.input)}</code>],
      ['工具执行 · getQuestions', !phase ? '等待校验' : error ? '校验失败 · ' + run.issues.join('、') : phase === 1 ?
        '参数合法' : '候选 ' + run.candidates + ' 道 · 命中 ' + run.result?.length + ' 道'],
      ['第 2 次模型调用 · 文字', run.output ?? (error && phase ? '未执行检索，演示暂停' : '等待工具结果')],
    ]}/>
    {run.result?.map(q => <div className={styles.question} key={q.id}><b>{q.id}</b>{q.title}</div>)}
    <ExecutionTimeline steps={['提取参数','检查字段','查询题库','根据结果出题']} index={phase} limit={error ? 1 : 3}
      change={phase => set({ phase })} paused={paused}/>
  </>
}

const answers: { label: string; text: string; levels: SdkExperiment['levels'] }[] = [
  { label: '简略回答', text: '下标不稳定。', levels:['partial','missing','missing','missing'] },
  { label: '普通回答', text: 'key 用来识别同级的项。插入后索引会变，可能让状态错位。', levels:['clear','partial','partial','missing'] },
  { label: '完整回答', text: 'key 在同级元素间标识身份。头插或重排后，原位置可能复用到另一条数据，输入框状态会串行。应使用数据中稳定且同级唯一的 ID。', levels:['clear','clear','clear','clear'] },
]
function Grading({ e, set }: Panel) {
  const run = gradeRun(e)
  const sample = answers.find(a => a.levels.every((v,i) => v === e.levels[i]))
  return <>
    <div className={styles.row}>
      <ScenarioSwitch label="样本答案" choices={answers.map(a => a.label)} value={sample?.label ?? ''}
        onChange={label => set({ levels: answers.find(a => a.label === label)!.levels, output:'完整输出', retried:false })}/>
      <Select title="返回样本" value={e.output} options={outputCases} choose={output => set({ output, retried:false })}/>
    </div>
    <div className={styles.question}><b>react-m-01</b>为什么不宜用数组下标作为 key？</div>
    <small>{sample?.text ?? '自定义等级 · 对照四项标准，重新计算分数。'}</small>
    <div className={styles.fields}>
      {criteria.map((title,i) => <Select key={title} title={title} options={levels} value={e.levels[i]}
        choose={level => set({ levels:e.levels.map((v,j) => i === j ? level : v), retried:false })}/>)}
    </div>
    <DataInspector items={[
      ['模型样本 · criteria', <code>{JSON.stringify(run.raw)}</code>],
      ['校验与纠正', run.corrected ? '第二次通过' : run.retryable ? '未通过 · 允许纠正一次' : run.values ? '通过 · ' + run.values.join(' + ') : 'HTTP ' + run.http + ' · 不重试'],
      ['程序算分', run.score === undefined ? '暂无分数' : run.score + ' / 100 分'],
    ]}/>
    {run.retryable && !run.corrected && <button className={styles.action} onClick={() => set({ retried:true })}>模拟纠正一次</button>}
    <small>等级取自示例，分数由代码计算。{levels.map(v => v + ' ' + points[v]).join('　')}</small>
  </>
}

const historySteps = ['首问','追问','重做第二轮','再追问']
function Session({ e, set, paused }: Panel) {
  const run = sessionRun(e)
  const timings = [['load','读历史',10],['generation','生成',90],['save','保存',15],['duration','平台时限',120]] as const
  return <>
    <ScenarioSwitch label="提交场景" choices={finishes} value={e.finish} onChange={finish => set({ finish, refreshed:false, lock:true, stage:3 })}/>
    <DataInspector items={[
      ['标签页 A · 从 v4 提交', run.a],['标签页 B · 从 v4 打开', run.b],
      ['数据库 · 当前快照', run.saved + ' · v' + run.revision],
    ]}/>
    <div className={styles.row}>
      <div className={styles.fields}>
        <button onClick={() => set({ refreshed:!e.refreshed })}><RefreshCw size={14}/>{e.refreshed ? '回到刷新前' : '模拟刷新 A'}</button>
        {run.concurrent && <label><input type="checkbox" checked={e.lock} onChange={event => set({ lock:event.target.checked, refreshed:false })}/>检查版本</label>}
      </div>
      <span role="status">{run.reload ? '刷新后读到 · ' + run.reload : e.stage < 2 ? '本轮尚未写入' : run.overwritten ? '关闭检查，后一次提交覆盖了前一次' :
        run.concurrent ? '两次请求都通过入口检查，只有先提交者能更新。' : run.receipt ? 'A 已收到保存回执' : 'A 未收到保存回执'}</span>
    </div>
    <ExecutionTimeline steps={['显示正文','检查结局','提交事务','回执结果']} index={e.stage}
      change={stage => set({ stage, refreshed:false })} paused={paused || e.refreshed}/>
    <details><summary>查看服务端历史 · 本次发送 {run.pending.length} 条</summary>
      <ScenarioSwitch label="历史操作" choices={historySteps} value={historySteps[e.historyIndex]}
        onChange={value => set({ historyIndex:historySteps.indexOf(value) })}/>
      <DataInspector items={[
        ['已保存',run.history.join(' → ') || '空'], ['发给模型',run.pending.join(' → ')],
        ['消息条数',run.pending.length + ' 条'],
      ]}/>
      <small>独立样本 · 重做时撤下旧答复，沿用原问题。再追问时使用重做成功后的新回答。</small>
    </details>
    <details><summary>独立实验 · 上线时间预算 · {run.total} / {e.duration} 秒 · {run.timeout}</summary>
      <div className={styles.budget}>{timings.map(([key,title,max]) => <label key={key}>{title} · {e[key]} 秒
        <input type="range" min={key === 'duration' ? 1 : 0} max={max} value={e[key]} onChange={event => set({ [key]:Number(event.target.value) })}/>
      </label>)}</div>
      <div className={styles.bar}>
        {timings.slice(0,3).map(([key]) => <span key={key} style={{width: e[key]/1.2+'%'}}/>)}
        <i style={{left:e.duration/1.2+'%'}}/>
      </div>
      <small>只模拟平台总时限，竖线是截止点。实际请求另有模型超时和取消信号。</small>
    </details>
  </>
}

const labs = { protocol: Protocol, tools: ToolCallViewer, grade: Grading, session: Session }
export default function Experiments({ view, change }: Props) {
  const Lab = labs[view.path as keyof typeof labs]
  return <section className={styles.lab} aria-label="本地实验">
    <Lab e={view.experiment} set={patch => change({ ...view.experiment, ...patch })} paused={!!view.node && !view.expanded}/>
  </section>
}

export function LabLink({ inspect, id, title }: { inspect: Props['inspect']; id: string; title: string }) {
  return <button className={styles.action} onClick={() => inspect(id)}>{title}<ArrowRight size={14}/></button>
}
