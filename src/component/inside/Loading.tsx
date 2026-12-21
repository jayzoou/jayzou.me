import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSearch, RotateCw, ArrowRightLeft } from 'lucide-react'
import { articleReport, type ArticleReport } from '../../lib/explore/articleReport'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import c from './Details.module.css'

const target = '/posts/js_core/#heading-9'
const failures = ['页面已就绪', '页面暂时无法显示', '页面不存在']

export default function Loading(props: ExampleProps) {
  const { topic, choose } = props
  const [redirected, jump] = useState(false)
  const [parallel, preload] = useState(true)
  const [failure, fail] = useState(0)
  const [attempt, request] = useState(0)
  const [report, set] = useState<ArticleReport | 'failed'>()
  useEffect(() => {
    if (!attempt) return
    const controller = new AbortController()
    async function read() {
      const response = await fetch('/posts/js_core/article-trace.json', { signal: controller.signal })
      if (!response.ok) throw new Error('Missing article trace')
      const value = articleReport.parse(await response.json())
      if (value.path !== '/posts/js_core') throw new Error('Wrong article')
      if (!controller.signal.aborted) set(value)
    }
    void read().catch(() => { if (!controller.signal.aborted) set('failed') })
    return () => controller.abort()
  }, [attempt])
  return <Scene {...props} hint="点时间条，比较模块何时开始请求"
    controls={topic.id === 'redirect' ? <Link className={s.action} to={target}>去新章节 →</Link>
      : topic.id === 'fallback' ? <div className={s.switcher}>{['正常', '模块失败', '未知地址'].map((word,i) =>
        <button type="button" key={word} aria-pressed={failure === i} onClick={() => fail(i)}>{word}</button>)}</div>
      : topic.id === 'report' ? <Link className={s.action} to="?part=static#machine">追溯原稿章节 →</Link>
      : <button type="button" className={s.action} onClick={() => preload(!parallel)}>{parallel ? '关闭预加载' : '开启预加载'}</button>}>
    <div className={s.mast}><strong>简明 JavaScript</strong><span>加载演练</span></div>
    <div className={c.body}>
      <button className={c.line} {...pin('redirect', props)} onClick={() => { choose('redirect'); jump(!redirected) }}>
        <ArrowRightLeft size={16}/><code>{redirected ? target : '/posts/js_core/closure/#heading-4'}</code>
        <small>{redirected ? '新址' : '旧址'}</small>
      </button>
      <button className={c.waterfall} data-parallel={parallel} {...pin('preload', props)}
        onClick={() => { choose('preload'); preload(!parallel) }}>
        <span><strong>{parallel ? '已开启' : '已关闭'}预加载</strong><small>请求顺序示意 →</small></span>
        {['HTML', '共享入口', '阅读布局', '文章模块'].map(name => <span key={name}><code>{name}</code><i/></span>)}
      </button>
      <button className={c.line} {...pin('fallback', props)} onClick={() => { choose('fallback'); fail(failure ? 0 : 1) }}>
        <RotateCw size={16}/>{failures[failure]}<small>{failure === 2 ? '换回原址' : failure ? '重试' : '模拟失败'}</small>
      </button>
      <button className={c.line} {...pin('report', props)} onClick={() => { choose('report'); set(undefined); request(n => n + 1) }}>
        <FileSearch size={17}/>构建记录<small>{attempt && !report ? '读取中…' : attempt ? '重新读取' : '读取实际产物'}</small>
      </button>
      {report && <div className={c.report} role="status">{report === 'failed' ? '记录不可用，请构建后重试。'
        : <>MDX 原稿 {report.bytes.toLocaleString('en-US')} B · {import.meta.env.DEV && report.page && '上次构建 '}
          {report.page ? 'HTML ' + report.page.bytes.toLocaleString('en-US') + ' B' : '尚无 HTML 记录'}</>}</div>}
    </div>
  </Scene>
}
