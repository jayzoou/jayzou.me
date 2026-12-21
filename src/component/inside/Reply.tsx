import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { publicReply, publicText } from '../../lib/ai/publicReply'
import s from './Inside.module.css'

const fragments = ['两次调用', ' createCounter()，', '创建了', '两份变量。']

export default function Reply({ paused }: { paused: boolean }) {
  const [record, original] = useState(false)
  const [buffer, setBuffer] = useState(false)
  const [batch, combine] = useState(false)
  const [step, seek] = useState(0)
  const [playing, play] = useState(false)
  const [cut, stop] = useState(false)
  const end = record ? publicReply.samples.length : 7
  const sample = publicReply.samples[step - 1]
  // Keep delivery, parsed events and UI commits independent in the teaching trace.
  const count = record ? sample?.chunks ?? 0 : [0, 0, 1, 2, 2, 3, 4, 4][step]
  const reads = record ? step ? publicReply.reads : 0 : Number(step >= 1) + Number(!buffer && step >= 4)
  const shown = record ? sample?.updates ?? 0 : batch ? Number(step === end) : count
  const text = record ? shown ? publicText : '' : fragments.slice(0, batch && shown ? fragments.length : shown).join('')
  useEffect(() => {
    if (!playing || paused) return
    const timer = window.setTimeout(() => {
      seek(step + 1)
      if (step + 1 === end) play(false)
    }, 680)
    return () => clearTimeout(timer)
  }, [playing, step, end, paused])

  function jump(to: number) {
    play(false)
    stop(false)
    seek(to)
  }
  return <>
    <div>
      <h2>一句回复，分几次到达？</h2>
      <p>需要讲解时，Hono 服务用 AI SDK 的 streamText 向百炼上的千问请求生成。文字被整理成 SSE 事件，沿着同一次 Fetch POST 响应送回浏览器。</p>
      <p>DefaultChatTransport 解析事件，useChat 更新消息，React 再交给 Markdown 组件排版。试着合并显示，比较三只计数器。</p>
      <div className={s.options}>
        {['逐段显示', '合并显示', '站内直达实录'].map((label, i) => <button key={label} type="button"
          aria-pressed={(record ? 2 : batch ? 1 : 0) === i} onClick={() => {
            if (record !== (i === 2)) jump(0)
            original(i === 2)
            combine(i === 1)
          }}>{label}</button>)}
      </div>
      {!record && <button type="button" role="switch" aria-checked={buffer} className={s.buffer} onClick={() => setBuffer(!buffer)}>
        <i />{buffer ? '一次读取全部事件' : '分两次读取事件'}
      </button>}
      <div className={s.links}><Link to="?part=stream&item=stream#parts">查看实现 ↘</Link><Link to="/ask/#explore=reply-demo">拆开完整实录 →</Link></div>
    </div>
    <div className={s.console}>
      <small>{record ? '公开实录 · 站内找文章，未调用模型' : '教学示意 · 固定片段，本地回放'}</small>
      <div className={s.meters}>
        <span>Fetch 读取<b>{reads}</b></span>
        <span>text-delta<b>{count}</b></span>
        <span>正文提交<b>{shown}</b></span>
      </div>
      <code className={s.event} aria-label={record ? '录制摘要' : '消息示意'}>{record
        ? 'POST /api/chat · ' + publicReply.bytes + ' B · SSE'
        : !step ? 'POST /api/chat → text/event-stream' : step === end ? 'data: {"type":"finish"}'
        : step === 1 || step === 4 ? (buffer ? 'Fetch · 同一批字节' : 'Fetch · 第 ' + reads + ' 批字节')
        : 'data: ' + JSON.stringify({ type: 'text-delta', delta: fragments[count - 1] })}</code>
      <div className={s.bubble}>{text || '等待文字…'}</div>
      <small role="status">{cut ? '连接中断 · 未收到 finish，已显示的文字保留' :
        record ? step ? sample.at + ' ms · ' + (shown ? '正文已更新' : '已收到文字，等待页面提交') : '点击播放，回看两次采样' :
        ['发送请求', buffer ? '读取全部字节' : '读取首批字节', '解析第 1 段', '解析第 2 段', buffer ? '继续解析同一批字节' : '读取第二批字节', '解析第 3 段', '解析第 4 段', '收到 finish · 回复完成'][step]}</small>
      <input type="range" aria-label="回放位置" min="0" max={end} value={step} onChange={e => jump(e.target.valueAsNumber)}/>
      <div className={s.buttons}>
        <button type="button" className={s.fire} onClick={() => {
          if (step === end || cut) jump(0)
          play(!playing)
        }}>{cut ? '重试' : playing ? '暂停' : step === end ? '重播' : '播放'}</button>
        <button type="button" className={s.alt} disabled={cut} onClick={() => jump(step === end ? 0 : step + 1)}>{step === end ? '回到开头' : '单步'}</button>
        {!record && <button type="button" className={s.alt} disabled={!step || step === end || cut} onClick={() => {
          play(false); stop(true)
        }}>模拟断流</button>}
      </div>
    </div>
  </>
}
