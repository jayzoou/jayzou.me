import { useEffect, useRef, useState } from 'react'
import { Choices, Lab, Results } from './Reading'
import styles from './Reading.module.css'

const main = ['等待冲印单', '忘记 return'] as const
const extra = ['返回片名', '抛出错误', '失败后返回默认片名'] as const
type Scenario = typeof main[number] | typeof extra[number]
const handlers: Record<Scenario, string> = {
  '返回片名': 'photo => photo.title',
  '等待冲印单': 'photo => { return loadPrint(photo.printId) }',
  '忘记 return': 'photo => { loadPrint(photo.printId) }',
  '抛出错误': "photo => { throw new Error('片名处理失败') }",
  '失败后返回默认片名': 'photo => photo.title',
}
type Request = {
  success: () => void
  failure: () => void
  print?: () => void
}

export function Chain() {
  const [scenario, setScenario] = useState<Scenario>('等待冲印单')
  const [states, setStates] = useState<string[]>([])
  const [print, setPrint] = useState('')
  const active = useRef<Request | undefined>(undefined)
  useEffect(() => () => { active.current = undefined }, [])
  function start(choice: Scenario) {
    setScenario(choice)
    setStates(['pending', 'pending', 'pending'])
    setPrint('')
    const request: Request = {
      success: () => resolve({ title: '阿橘的红围巾', printId: 17 }),
      failure: () => reject(new Error('照片找不到了')),
    }
    active.current = request
    let resolve: (photo: { title: string; printId: number }) => void
    let reject: (error: Error) => void
    const p1 = new Promise<{ title: string; printId: number }>((ok, fail) => { resolve = ok; reject = fail })
    function getPrint() {
      setPrint('等待冲印单')
      return new Promise<string>(finish => {
        request.print = () => {
          finish('第 17 号')
          setPrint('冲印单已返回')
        }
      })
    }
    const p2 = p1.then(photo => {
      if (active.current !== request) return
      if (choice === '抛出错误') throw new Error('片名处理失败')
      if (choice === '等待冲印单') return getPrint()
      if (choice === '忘记 return') { void getPrint(); return }
      return photo.title
    })
    const p3 = p2.catch((error: unknown) => {
      if (choice === '失败后返回默认片名') return '照片找不到了'
      throw error
    })
    function record(index: number, text: string) {
      if (active.current === request) setStates(values => values.map((item, i) => i === index ? text : item))
    }
    ;[p1, p2, p3].forEach((promise, index) => {
      void promise.then(value => record(index, 'fulfilled · ' + (typeof value === 'object' ? JSON.stringify(value) : String(value))),
        (error: unknown) => record(index, 'rejected · ' + String(error)))
    })
  }
  const waiting = states[0] === 'pending'
  const result = states[1]?.split(' · ')[1]
  return <Lab title="手动返回照片和冲印单">
    <Choices label="写法" options={main} value={scenario} onChange={start} />
    <div className="js-source">p2 = p1.then({handlers[scenario]})</div>
    <div className="lesson-controls">
      <button type="button" onClick={() => start(scenario)}>{states.length ? '重新请求' : '请求照片'}</button>
      <button type="button" disabled={!waiting} onClick={() => active.current?.success()}>照片成功</button>
      {print && <button type="button" disabled={print !== '等待冲印单'} onClick={() => active.current?.print?.()}>冲印单返回</button>}
    </div>
    <p role="status">{!states.length ? '选一种写法，再让照片先回来。' : waiting ? '正在等照片。' :
      scenario === '忘记 return' && print ? '下一步已经拿到 undefined。' + (print === '等待冲印单' ? '冲印单还在路上。' : '现在单子到了，也来不及了。') :
      print === '等待冲印单' ? '照片到了，下一步还在等冲印单。' :
      states[1]?.startsWith('rejected') && scenario === '失败后返回默认片名' ? '照片请求失败，catch 返回了默认片名「照片找不到了」。' :
      states[1]?.startsWith('rejected') ? '请求链出错了。' + result : '下一步拿到的是' + result + '。'}</p>
    <details>
      <summary>看每一步的状态，试试出错时会怎样</summary>
      <p>p1 取照片，p2 由 then 返回，p3 由 catch 返回。</p>
      <Choices label="其他写法" options={extra} value={scenario} onChange={start} />
      <div className="js-source">p3 = p2.catch({scenario === '失败后返回默认片名' ? "() => '照片找不到了'" : 'err => { throw err }'})</div>
      <button type="button" disabled={!waiting} onClick={() => active.current?.failure()}>照片失败</button>
      <Results rows={['p1', 'p2', 'p3'].map((name, i) => [name, states[i] ?? '未请求'])} />
    </details>
  </Lab>
}

const jobs = [['红围巾', 800], ['蓝围巾', 600], ['黄围巾', 400]] as const
export function Timeline() {
  const [parallel, setParallel] = useState(false)
  const total = jobs.reduce((sum, [, ms]) => sum + ms, 0)
  const longest = Math.max(...jobs.map(([, ms]) => ms))
  return <Lab title="三张底片的冲印时间">
    <Choices label="发起方式" options={['串行', '并发'] as const} value={parallel ? '并发' : '串行'}
      onChange={value => setParallel(value === '并发')} />
    <p>假设三个请求互不依赖，耗时固定。横轴从 0 到 {total} 毫秒。</p>
    {jobs.map(([name, duration], i) => {
      const start = parallel ? 0 : jobs.slice(0, i).reduce((sum, [, ms]) => sum + ms, 0)
      return <div key={name}>
        {name} · {start} 至 {start + duration} 毫秒
        <div className={styles.track}><div className={styles.bar}
          style={{ marginLeft: start / total * 100 + '%', width: duration / total * 100 + '%' }} /></div>
      </div>
    })}
    <p role="status">等到全部完成，共 {parallel ? longest : total} 毫秒。</p>
  </Lab>
}
