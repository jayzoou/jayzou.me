import { sessionData } from './edition'
import {evidenceUnits} from './evidencePaths'
import { Diagnosis } from './Diagnosis'
import { useState } from 'react'
import { ArrowRight, CodeXml, RotateCcw } from 'lucide-react'
import { RagExperiment } from '../../shared/experiments/RagExperiment'
import styles from './RagExperiment.module.css'
import { defaults, question } from '../../shared/ai/ragLab'
import type { LessonProps } from './App'
import { LessonFrame, Quiz } from './LessonFrame'
import { Download, Sandbox } from './Build'
import { guideKey, type Progress } from './progress'
import { href, libraryUnits, type LibraryUnit } from './course'
import { guideSteps } from './guideSteps'
import { guideProject, starter } from './guideProject'

const bridge = `<script>
const notify = data => parent.postMessage(data, '*')
window.addEventListener('message', event => {
  if (event.source !== parent) return
  if (typeof event.data?.guide === 'string') restoreGuide(event.data.guide)
  const resize = () => notify({ height: document.body.offsetHeight })
  new ResizeObserver(resize).observe(document.body)
  resize()
}, { once: true })
document.addEventListener('guide-imported', () => notify({ guide: saved }))
document.addEventListener('click', e => {
  if (e.target.closest('button, input[type=checkbox]')) notify({ tried: true })
})
document.addEventListener('submit', () => notify({ tried: true }))
</script>`

function GuidePreview({ unit, progress }: { unit: LibraryUnit; progress?: Progress }) {
  const [mode, select] = useState<'previous' | 'bug' | 'current'>('current')
  const [attempt, reset] = useState(0)
  const [temporary, fail] = useState(false)
  const current = mode === 'current'
  const previous = libraryUnits[unit.version - 2]
  const version = mode === 'previous' && previous ? previous : unit
  const starting = mode === 'previous' && !previous
  const info = guideSteps[unit.id]
  const source = starting ? starter : guideProject(version.version, mode === 'bug').source
  const v = version.version
  const name = 'guide-v' + v + '.html'
  function initial() {
    if (!progress || starting) return {}
    try {
      const guide = sessionData.getItem(guideKey)
      return guide && guide.length <= 4000 ? { guide } : {}
    } catch { fail(true); return {} }
  }
  return <>
    <section className="bench" id="preview" aria-label="项目实作">
      <div className="between bench-head">
        <b>V{starting ? 0 : v} <span>{starting ? '放入原文' : guideSteps[version.id].action}</span></b>
        {progress && <div className="variant" role="group" aria-label="对比本节改动">
          <button aria-pressed={mode === 'previous'} onClick={() => select('previous')}>{previous ? '上节成品' : '起始页面'}</button>
          {previous && <button aria-pressed={mode === 'bug'} onClick={() => select('bug')}>复现问题</button>}
          <button aria-pressed={current} onClick={() => select('current')}>本节成品</button>
        </div>}
      </div>
      <p className="instruction">{mode === 'previous' && previous ? guideSteps[previous.id].next : current ? info.task : info.problem}</p>
      <Sandbox key={attempt + mode} title="阿橘图书馆助手" source={source} bridge={bridge} initial={initial}
        receive={data => {
          if (data.tried) progress?.mark('tried')
          if (progress && current && typeof data.guide === 'string' && data.guide.length <= 4000) {
            try {
              if (data.guide.trim()) sessionData.setItem(guideKey, data.guide)
              else sessionData.removeItem(guideKey)
            } catch { fail(true) }
          }
        }}/>
      <div className="between bench-bottom">
        <button className="quiet" onClick={() => reset(attempt + 1)}><RotateCcw size={14}/>重新试用</button>
        {starting ? <Download source={starter} name="guide-start.html" label="下载起始页面"/> :
          current ? <Download source={source} name={name} label={'下载 V' + v + ' 源码'}/> :
          <button className="inline-link" onClick={() => select('current')}>应用本节修改 →</button>}
      </div>
    </section>
    {progress && <p className="storage-note">{temporary ? '存储不可用，换节后会使用示例指南。' :
      current ? '本标签页只沿用本节成品中已导入的指南。下载文件只含示例，切换版本会重置未导入的修改。' :
        '当前是对比版本，修改不会写入你的指南。'}</p>}
  </>
}

export function Demo() {
  return <section className="demo-project learning-demo" id="demo">
    <h2>试用成品</h2>
    <p>打开引用，再试试资料缺失或两段原文互相矛盾。这里使用独立样例，试用不会记录进度或修改课程指南。</p>
    <GuidePreview unit={libraryUnits[4]}/>
  </section>
}

function GuideExperiment({ unit, progress }: {
  unit: Extract<LibraryUnit, { experiment: string }>; progress: Progress
}) {
  const [value, setValue] = useState({ ...defaults, k: 2 })
  return <section className="work guide-experiment" aria-label="动手实验">
    <div className="kicker"><span className="signal"/>独立样例 · {question}</div>
    <p>{unit.id === 'search'
      ? '把候选数调到 1，移除周日资料。现在排第一的是哪一天？把数量调回 5，能找回缺失的周日吗？'
      : '打开 [1]，点「换成周六的时间」，然后运行核对。注意编号有没有跟着变。'}</p>
    <RagExperiment mode={unit.experiment} styles={styles} value={value}
      change={next => { setValue(next); progress.mark('tried') }}/>
    <details><summary>查看解释</summary>
      <p>{unit.id === 'search' ? '这里只调整截取的段落数。原文里已经没有周日，多选几条也找不到。这个样例按候选顺序编号，课程成品则保留原文编号。' :
        '编号 1 始终指向周日 17:00。回答一旦改成 19:00，链接依然能打开，但这句话已经和原文矛盾。'}</p>
    </details>
  </section>
}

export function Lesson(props: LessonProps) {
  const { unit, progress } = props
  if (!('version' in unit)) return null
  if (props.lab && 'experiment' in unit) return <LessonFrame {...props}>
    <GuideExperiment unit={unit} progress={progress}/>
    <div className="actions">
      <a className="primary" href={href(unit.id) + '#preview'}>在助手里试 <ArrowRight size={16}/></a>
      <a className="subtle" href={href(unit.id) + '#quiz'}>做这节的练习题</a>
    </div>
  </LessonFrame>
  const info = guideSteps[unit.id]
  const { source, focus } = guideProject(unit.version)
  return <LessonFrame {...props}>
    <p className="intro">{info.intro}</p>
    {unit.id === 'verify' && <a className="inline-link" href="#diagnose">进入 RAG 故障定位 · 实测与对照 <ArrowRight size={16}/></a>}
    <GuidePreview unit={unit} progress={progress}/>
    <section id="build" className="explain">
      <h2>{info.principle}</h2>
      <ol className="directions">{info.steps.map(text => <li key={text}>{text}</li>)}</ol>
      <div className="code-caption"><CodeXml size={16}/>这一步的关键代码</div>
      <pre tabIndex={0}><code>{focus}</code></pre>
    </section>
    <details className="acceptance file-view">
      <summary>查看成品完整代码 · guide-v{unit.version}.html</summary>
      <pre tabIndex={0}><code>{source}</code></pre>
    </details>
    {'experiment' in unit && <details id="experiment" className="lab-more">
      <summary>拆开看 · {unit.labTitle}</summary>
      <GuideExperiment unit={unit} progress={progress}/>
    </details>}
    {unit.version===4&&<p className="next-goal"><a href={evidenceUnits[0].path}>继续试验 · 更新文档，再点一次旧回答的引用 →</a></p>}
    <Quiz info={info} progress={progress}/>
    <p className="next-goal">{info.next}</p>
    {unit.id === 'verify' && <Diagnosis/>}
  </LessonFrame>
}
