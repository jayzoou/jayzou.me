import { useState } from 'react'
import { Playback } from '../../../lab/Playback'
import { Lab, Pick } from '../Lab'
import { waits } from './schedule'
import s from './Labs.module.css'

const options = ['立即成功', '微任务完成', '定时器完成'] as const
type Mode = typeof options[number]

function sequence(mode: Mode) {
  const timer = mode === '定时器完成'
  const ready = mode === '立即成功'
  const steps = []
  let probe = '读取进度'
  let screen = 0
  for (let batch = 1; batch <= 3; batch++) {
    const source = batch === 1 ? '点击任务' : '恢复函数的微任务'
    steps.push({ task: source, batch, screen, micro: '', timer: probe,
      note: (batch === 1 ? '先登记读进度的定时器。' : '从 await 后面继续。') + '算完第 ' + batch + ' 批，写入进度。' })
    if (batch === 3) break
    const resume = '继续算第 ' + (batch + 1) + ' 批'
    steps.push({ task: '遇到 await', batch, screen,
      micro: ready ? resume : timer ? '' : '完成 Promise',
      timer: [probe, timer && '完成 Promise'].filter(Boolean).join(' → '),
      note: ready ? 'Promise 已经成功。把恢复函数的微任务排进去，当前函数暂停。' :
        'Promise 还在等待。先登记怎样恢复函数，等结果到了才能安排恢复。' })
    if (timer) {
      if (probe) {
        probe = ''
        steps.push({ task: '读进度的定时器', batch, screen, micro: '', timer: '完成 Promise',
          note: '微任务已清空。先登记的定时器读到了第 1 批。' })
      }
      screen = batch
      steps.push({ task: '一次可能的绘制', batch, screen, micro: '', timer: '完成 Promise',
        note: '假定浏览器这时更新画面。实际运行时也可能跳过这一步。' })
    }
    if (!ready) steps.push({ task: timer ? '完成 Promise 的定时器' : '完成 Promise 的微任务',
      batch, screen, micro: resume, timer: probe,
      note: '调用 resolve，恢复函数的微任务入队。' + (timer ? '接下来可以处理这个微任务。' : '同一次检查还要继续。') })
  }
  if (probe) steps.push({ task: '读进度的定时器', batch: 3, screen, micro: '', timer: '',
    note: '循环结束，微任务清空。这里假设先运行定时器，它读到 3。' })
  steps.push({ task: '更新画面', batch: 3, screen: 3, micro: '', timer: '',
    note: timer ? '这里演示了三次绘制。两次任务之间也可能没有绘制。' : '三个进度都写进了 DOM，画面从 0 直接到 3。' })
  return steps
}

function Steps({ mode }: { mode: Mode }) {
  const [step, seek] = useState(0)
  const steps = sequence(mode)
  const current = steps[step]
  return <>
    <div className={s.line}>{waits[mode === '立即成功' ? 'ready' : mode === '微任务完成' ? 'micro' : 'timer'][1]}</div>
    <dl className={s.queues}>
      <dt>当前</dt><dd>{current.task}</dd>
      <dt>微任务</dt><dd>{current.micro || '空'}</dd>
      <dt>待运行的定时器</dt><dd>{current.timer || '无'}</dd>
    </dl>
    {[['DOM 进度', current.batch], ['画面示意', current.screen]].map(([label, value]) =>
      <div className={s.meter} key={label}><span>{label}</span>
        <progress value={value} max={3} aria-label={String(label)} /><b>{value} / 3</b></div>)}
    <div className={s.caption} role="status">{current.note}</div>
    <Playback key={mode} step={step} last={steps.length - 1} label="三批计算推演" seek={seek} delay={2100} />
  </>
}

export function Replay() {
  const [mode, select] = useState<Mode>('微任务完成')
  return <Lab title="放慢三批计算" kind="教学推演 · 一种可能的顺序">
    <Pick label="怎样完成 Promise" options={options} value={mode} onPick={select} />
    <Steps key={mode} mode={mode} />
  </Lab>
}
