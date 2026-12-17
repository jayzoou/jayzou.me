import { useState, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import TreePlot, { type Point } from './TreePlot'
import { countPeople } from './callTrace'

const positions = new Map([['公司', 51], ['技术部', 32], ['产品部', 80], ['前端组', 16], ['后端组', 49]])

export default function Calls({ children, intro }: { children: ReactNode; intro: string }) {
  const [people, change] = useState(2)
  const { steps, nodes } = countPeople(people)
  const player = usePlayer(steps.length-1, 2)
  const { index, go, hint, done } = player
  const { stack, totals, returned } = steps[index]
  const current = stack.at(-1)
  const next = steps[index+1]
  const recipient = next?.stack.at(-1)?.name
  const target = recipient ?? current?.name
  const waiting = new Map(stack.map(call => [call.name,call.total]))
  const points: Point<string>[] = nodes.map(node => {
    const value = totals.get(node.id) ?? waiting.get(node.id) ?? node.direct
    return {
      ...node, x: positions.get(node.id) ?? 50, badge: value,
      label: node.id+' '+value+' 人',
      state: totals.has(node.id) ? 'visited' : current?.name === node.id ? 'active' : waiting.has(node.id) ? 'waiting' : undefined,
    }
  })

  function choose(id: string) {
    if (id === target) go(index+1)
    else if (next.returned) go(index, recipient ? '只报给上一级。谁刚刚在等它？' : '所有部门都报完了，点公司查看总数。')
    else go(index, totals.has(id) ? '这里已经统计过了。' : '从左到右，点还没统计的下级。')
  }

  const question = !current ? '公司返回 '+totals.get('公司')+'，统计完成'
    : !recipient ? '公司合计 '+current.total+' 人'
      : next.returned ? current.name+'的 '+current.total+' 人报给谁？'
        : current.name+'已记下 '+current.total+' 人，接着问谁？'
  const detail = !current ? '调用栈已空，每个人只算一次。'
    : returned ? returned.name+'返回 '+returned.total+'，'+(current.total-returned.total)+' + '+returned.total+' = '+current.total+'。'+(!recipient ? '点公司。' : '')
      : next.returned ? '没有下级了，点图里的上一级。' : '点第一个还没统计的下级。'

  return <>
    <Lab title="调用栈">
      <TreePlot label="公司组织图" points={points} choose={done ? undefined : choose} returning={returned?.name}/>
      <div className="ax-status at-status" role="status">
        <strong>{question}</strong>{hint || detail}
      </div>
      <Player player={player}/>
      <div className="at-line">
        <span>调用栈</span>
        <div>{stack.length ? stack.map(({name,total}) => <b key={name}>{name} {total}</b>) : '空'}</div>
      </div>
      <Slider label="前端组人数" min={0} max={8} value={people} change={value => { change(value); go(index) }}/>
      <div className="at-key"><span>正在算</span><span>等下级</span><span>已返回</span></div>
    </Lab>
    <Source intro={intro} line={done || next.returned ? 6 : returned ? 4 : 2}>{children}</Source>
  </>
}

const cases = {
  '没有下级': ['前端组直属 2 人，没有下级。','返回人数','没有更小的部门，直接返回 2。'],
  '直属为零': ['技术部直属 0 人，下面还有两个组。','继续调用','还得统计前端和后端，直属为零也要往下问。'],
  '出现环路': ['公司问技术部，技术部又要问公司。','报告循环','公司还在等技术部。沿这条路再问一次就会重复。'],
} as const
type Case = keyof typeof cases

export function StopPractice() {
  const [sample, select] = useState<Case>('直属为零')
  const [answer, set] = useState('')
  const [question, correct, reason] = cases[sample]
  return <Lab title="递归什么时候停">
    <Pick label="部门情况" options={Object.keys(cases) as Case[]} value={sample} change={value => { select(value); set('') }}/>
    <div className="ax-status at-status" role="status">
      <strong>{question}</strong>
      {!answer ? '下一步怎么做？' : (answer === correct ? '对。' : '再想想。')+reason}
    </div>
    <div className="al-actions ax-decide">{['继续调用','返回人数','报告循环'].map(option =>
      <button key={option} aria-pressed={answer === option} onClick={() => set(option)}>{option}</button>
    )}</div>
  </Lab>
}
