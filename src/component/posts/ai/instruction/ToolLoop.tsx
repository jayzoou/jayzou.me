import { useContext, useEffect, useState } from 'react'
import { advance, begin, type RunState } from '../../../../lib/lab/checkout'
import { completeRule } from '../../../../lib/lab/codeLesson'
import { lessonMode } from '../../event-loop/lessonMode'
import { Choices, Panel } from './Panel'
import s from './Workshop.module.css'

type Props = { weights: Float64Array; draft: string[] }

function Handoff({ weights, draft }: Props) {
  const [state, set] = useState(() => begin(weights, draft))
  const ran = state.total !== undefined
  const delivered = state.next === 'write'
  return <>
    <small>固定用「金额 ≥ 50」试账。店规写的是满 20 元免配送费。</small>
    <div className={s.sheet} aria-live="polite">
      <div className={s.row}><b>模型发出</b>{state.log[0].text}</div>
      <div className={s.wire} data-on={ran}>↓ {ran ? '软件已执行' : '工具没接上'}</div>
      <div className={s.row}><span className={s.blue}>收银台</span>
        {ran ? '试算 1 次，实收 ' + state.total + ' 元' : '试算 0 次，没有小票'}
      </div>
      <div className={s.wire} data-on={delivered}>↑ {delivered ? '软件已送回' : '尚未回传'}</div>
      <div className={s.row}><b>给模型的新消息</b>{delivered ? '店规 20｜实收 ' + state.total : '无'}</div>
      <div className={s.row}>模型接着写{delivered ? <b>{state.log[2].text}</b> : '还没再问它'}</div>
    </div>
    <button type="button" className={s.primary} onClick={() => set(delivered ? begin(weights, draft) : advance(state, weights, true))}>
      {delivered ? '断开，重新试' : ran ? '把小票递给模型' : '接上工具，跑一次'}
    </button>
    <small>{delivered ? '多了一句修改请求。再看一眼，上面的程序改了吗？' :
      ran ? '你看见小票了。模型这会儿也看见了吗？' : '请求写完了。收银台算了几次钱？'}</small>
  </>
}

export function HandoffLab() {
  return <Panel title="请求送到哪儿了？" action="先拔掉工具">{({ assistant, code }) =>
    <Handoff weights={assistant[60]} draft={completeRule(code[14], '满').words} />
  }</Panel>
}

const actions = { run: '软件试算', return: '送回实收金额，模型再写', write: '软件检查改写权限', test: '软件跑四张小票', stop: '已停下' }

function Log({ state }: { state: RunState }) {
  return <div className={s.log} aria-live="polite">
    {state.log.map(({ who, text }, i) => <div key={i} data-model={who === '模型'}>
      <strong>{who}</strong><span>{text}</span>
    </div>)}
  </div>
}

function Run({ weights, draft }: Props) {
  const mode = useContext(lessonMode)
  const [write, permit] = useState(0)
  const [state, set] = useState(() => begin(weights, draft))
  const [playing, play] = useState(true)
  const ended = state.next === 'stop'
  useEffect(() => {
    if (!playing || ended || mode === 'read') return
    const timer = window.setTimeout(() => set(advance(state, weights, write === 0)), 1550)
    return () => window.clearTimeout(timer)
  }, [ended, playing, state, weights, write, mode])
  function restart() {
    set(begin(weights, draft))
    play(true)
  }
  return <>
    <Choices label="改写权限，切换后重跑" items={['允许修改', '只读']} value={write}
      change={n => { permit(n); restart() }} />
    <div className={s.sheet}>
      <div className={s.row}>会员条件<b>金额 &gt;= {state.draft[3]}</b></div>
      <Log state={state} />
    </div>
    <small>{ended ? write ? '它提了修改，软件没写进去。换个权限再跑呢？' :
      '两次送回的数不同。看看最后一行，再试「只读」。' : '下一步 · ' + actions[state.next]}</small>
    <div className={s.choices}>
      <button type="button" onClick={restart}>重来</button>
      <button type="button" disabled={ended} onClick={() => play(!playing)}>{playing && !ended ? '暂停' : '继续'}</button>
      <button type="button" disabled={ended} onClick={() => { play(false); set(advance(state, weights, write === 0)) }}>走一步</button>
    </div>
  </>
}

export function Loop() {
  return <Panel title="从试算到复测" action="让它自己修">{({ assistant, code }) =>
    <Run weights={assistant[60]} draft={completeRule(code[14], '满').words} />
  }</Panel>
}
