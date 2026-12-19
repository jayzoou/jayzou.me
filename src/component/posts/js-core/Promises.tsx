import { useEffect, useRef, useState } from 'react'
import { getArticle } from '../../../content/catalog'
import { Choices, Lab, Results } from './Reading'
import styles from './Reading.module.css'

const cases = ['返回标题', '等待作者', '忘记 return', '抛出错误', '失败后返回默认标题'] as const
type Scenario = typeof cases[number]
const handlers: Record<Scenario, string> = {
  '返回标题': 'article => article.title',
  '等待作者': 'article => { return loadAuthor(article.authorId) }',
  '忘记 return': 'article => { loadAuthor(article.authorId) }',
  '抛出错误': "article => { throw new Error('标题处理失败') }",
  '失败后返回默认标题': 'article => article.title',
}
type Request = {
  success: () => void
  failure: () => void
  author?: () => void
}

export function Chain() {
  const [scenario, setScenario] = useState<Scenario>('等待作者')
  const [states, setStates] = useState<string[]>([])
  const [author, setAuthor] = useState('')
  const active = useRef<Request | undefined>(undefined)
  useEffect(() => () => { active.current = undefined }, [])
  function start(choice: Scenario) {
    setScenario(choice)
    setStates(['pending', 'pending', 'pending'])
    setAuthor('')
    const request: Request = {
      success: () => resolve({ title: getArticle('/posts/english/grammar')?.title ?? '文章 A', authorId: 100 }),
      failure: () => reject(new Error('文章不存在')),
    }
    active.current = request
    let resolve: (article: { title: string; authorId: number }) => void
    let reject: (error: Error) => void
    const p1 = new Promise<{ title: string; authorId: number }>((ok, fail) => { resolve = ok; reject = fail })
    function getAuthor() {
      setAuthor('等待作者')
      return new Promise<string>(finish => {
        request.author = () => {
          finish('Jay')
          setAuthor('已返回 Jay')
        }
      })
    }
    const p2 = p1.then(article => {
      if (active.current !== request) return
      if (choice === '抛出错误') throw new Error('标题处理失败')
      if (choice === '等待作者') return getAuthor()
      if (choice === '忘记 return') { void getAuthor(); return }
      return article.title
    })
    const p3 = p2.catch((error: unknown) => {
      if (choice === '失败后返回默认标题') return '文章不存在'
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
  return <Lab title="手动返回文章和作者">
    <p>p1 取文章，p2 是 then 返回的 Promise，p3 是 catch 返回的 Promise。选择一种写法就会发起一轮模拟请求。</p>
    <Choices label="写法" options={cases} value={scenario} onChange={start} />
    <div className="js-source">p2 = p1.then({handlers[scenario]}){'\n'}p3 = p2.catch({scenario === '失败后返回默认标题' ? "() => '文章不存在'" : 'err => { throw err }'})</div>
    <div className="lesson-controls">
      <button type="button" onClick={() => start(scenario)}>{states.length ? '重新请求' : '请求文章'}</button>
      <button type="button" disabled={states[0] !== 'pending'} onClick={() => active.current?.success()}>文章成功</button>
      <button type="button" disabled={states[0] !== 'pending'} onClick={() => active.current?.failure()}>文章失败</button>
      {author && <button type="button" disabled={author !== '等待作者'} onClick={() => active.current?.author?.()}>作者返回</button>}
    </div>
    <Results rows={['p1', 'p2', 'p3'].map((name, i) => [name, states[i] ?? '未请求'])} />
    <p role="status">{author}{author && scenario === '忘记 return' && '，p2 没有等它。'}</p>
  </Lab>
}

const jobs = [['正文', 800], ['评论', 600], ['推荐', 400]] as const
export function Timeline() {
  const [parallel, setParallel] = useState(false)
  const total = jobs.reduce((sum, [, ms]) => sum + ms, 0)
  const longest = Math.max(...jobs.map(([, ms]) => ms))
  return <Lab title="同一篇文章的三个请求">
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
