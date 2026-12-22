import { usePersonalRecords } from '../records'
import type { ExerciseTask } from './foundationTasks'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Play, RotateCcw } from 'lucide-react'
import { Download } from '../Build'
import { rankingPath, questionPath } from '../retrievalPaths'
import * as rankExercise from './rankTask'
import * as base from './ragTask'
import { diagnosis, labels as diagnosisLabels, practiceLink as originalLink, type Result } from '../rag'
import { replayFile } from './ragTask'
import '../diagnosis.css'

export type RagResult = Result & { values: string[] }
type Props = {
  exercise?: ExerciseTask
  ranking: boolean
  source: string
  stored: boolean
  result?: RagResult
  seen: boolean
  change: (patch: { source?: string; ragResult?: RagResult; seen?: boolean }) => void
  running: (flag: boolean) => void
}
export function RagWorkspace({ exercise,ranking,source, stored, result, seen, change, running }: Props) {
  const remote = usePersonalRecords()
  const {contract,solution,starter,tests} = exercise ?? (ranking ? rankExercise : base)
  const labels=exercise?.labels ?? (ranking?rankExercise.labels:diagnosisLabels)
  const practiceLink=exercise?.practice ?? (ranking?questionPath(true):originalLink)
  const [sample, choose] = useState(0)
  const [reference, show] = useState(false)
  const [error, warn] = useState('')
  const [run, setRun] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)
  const row = tests[sample]
  const values = result?.values
  const ok = result?.count === tests.length
  const active = reference ? solution : source
  useEffect(() => {
    if (!run) return
    function stop(reason: string) {
      warn(reason)
      running(false)
      setRun('')
    }
    function receive(e: MessageEvent) {
      if (!frame.current || e.source !== frame.current.contentWindow || !e.data?.rag) return
      const output: unknown = e.data.values
      if (!Array.isArray(output) || output.length !== tests.length || !output.every((x) => typeof x === 'string')) {
        stop(String(e.data.error || '复测失败，请检查返回值。').slice(0, 160))
        return
      }
      const first = tests.findIndex((t, n) => output[n] !== t.expected)
      choose(first < 0 ? 0 : first)
      change({
        ragResult: {
          values: output,
          count: tests.filter((t, n) => output[n] === t.expected).length,
          total: tests.length,
          referenceSeen: seen,
          testedAt: Date.now(),
        },
      })
      stop('')
    }
    const timer = window.setTimeout(() => stop('没有收到复测结果。检查浏览器是否允许运行本地 Worker。'), 5000)
    window.addEventListener('message', receive)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('message', receive)
    }
  }, [run, change, running, seen, tests])
  function edit(code: string) {
    warn('')
    change({ source: code, ragResult: undefined })
  }
  return (
    <section className="rag-work" aria-label={exercise?exercise.heading:ranking?'融合排序实作':'RAG 排障实作'}>
      <div className="between">
        <a className="inline-link" href={exercise?exercise.path:ranking?rankingPath:diagnosis}>
          ← {exercise?'回到对应课节':ranking?'回到排序实验':'回到课程排障'}
        </a>
        <a className="inline-link" href={practiceLink}>
          闭卷练一题 <ArrowRight size={15} />
        </a>
      </div>
      {exercise?<><h2>{exercise.heading}</h2><p>{exercise.intro}</p></>:ranking?<><h2>写一个能回退的排序函数</h2><p>按两路名次融合，验证重排索引，再取前 k 段。第一组用 Q05 实测排名，另九组模拟超时和边界情况。</p></>:<><h2>写一个能定位故障的函数</h2>
      <p>每次只给函数一份记录。找出最早的一处偏差，返回对应的英文标记。先用 Q08，再用 9 份模拟记录检查。</p></>}
      <div className="rd-work-grid">
        <div>
          <div className="between">
            <h3>输入记录</h3>
            <select aria-label="复测记录" value={sample} onChange={(e) => choose(Number(e.target.value))}>
              {tests.map((t, n) => (
                <option value={n} key={t.name}>
                  {values ? (values[n] === t.expected ? '✓ ' : '× ') : ''}
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <pre>
            {JSON.stringify(row.trace, null, 1).replace(
              /\[\s+([^\]]+)\]/g,
              (_, ids: string) => '[' + ids.trim().replace(/\s+/g, ' ') + ']',
            )}
          </pre>
          <p className="rd-meta">
            {exercise ? '模拟记录 · 切换样本，检查哪些输入应该改变结果。' : ranking ? (sample<2?'Q05 的 N 是采样率条款。先看融合顺序，再用 order 映射。':'模拟输入 · 对照下方判断顺序。') : sample === 0
              ? 'A 是普通页规则，B 是活动页例外。sent 按同版路由还原，text 表示有无正文。'
              : '模拟记录 · 可切换样本，逐项对照输入。'}
          </p>
          <h3>返回值</h3>
          {Object.entries(labels).map(([key, label]) => (
            <div className="rd-key" key={key}>
              <code>{key}</code>
              {label}
            </div>
          ))}
        </div>
        <div>
          <div className="between">
            <h3>{reference ? '参考实现 · 只读' : '我的实现'}</h3>
            <button
              className="inline-link"
              disabled={!!run}
              onClick={() => {
                if (!reference) change({ seen: true })
                show(!reference)
              }}
            >
              {reference ? '返回我的草稿' : '查看参考实现'}
            </button>
          </div>
          <textarea
            aria-label={exercise?exercise.title:ranking?'排序函数':'排障函数'}
            value={active}
            spellCheck={false}
            readOnly={reference || !!run}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="rd-next">
            <button
              className="primary"
              disabled={!!run || reference || !source.trim()}
              onClick={() => {
                warn('')
                running(true)
                setRun(replayFile(source,ranking,exercise))
              }}
            >
              <Play size={15} />
              {run ? '复测中…' : '验证我的代码'}
            </button>
            <Download
              name={exercise?exercise.slug+(reference?'-reference':'')+'.html':ranking?(reference?'rank-reference.html':'rank.html'):reference ? 'rag-reference.html' : 'rag-diagnosis.html'}
              source={replayFile(active,ranking,exercise)}
              label={reference ? '下载参考版' : '下载离线实作'}
            />
            {!reference && (
              <button
                className="quiet"
                disabled={!!run}
                onClick={() => {
                  if (source === starter || confirm('恢复起始代码会替换当前草稿。继续吗？')) edit(starter)
                }}
              >
                <RotateCcw size={14} />
                重置代码
              </button>
            )}
          </div>
          <p className="rd-meta">
            {reference
              ? '参考版不会替换草稿，也不计入验证。'
              : stored
                ? remote ? '个人草稿 · 查看顶部保存状态' : '草稿保存在本浏览器。改动后需重新验证。'
                : '暂时无法保存，离开前请下载。'}
          </p>
          {error && (
            <p role="alert" className="rd-reason">
              {error}
            </p>
          )}
          {result && !reference && (
            <div role="status" className={'rd-reason' + (ok ? ' pass' : '')}>
              <b>
                {result.count} / {tests.length} 项通过 ·{' '}
                {result.referenceSeen ? '看过参考实现' : '验证前未打开参考实现'}
              </b>
              <p>
                {row.name} 返回 <code>{values?.[sample] || '空值'}</code>，预期 <code>{row.expected}</code>。
              </p>
              <p>{row.reason}</p>
              {!ok && (
                <button
                  className="inline-link"
                  onClick={() => {
                    for (let n = 1; n <= tests.length; n++) {
                      const j = (sample + n) % tests.length
                      if (values?.[j] !== tests[j].expected) {
                        choose(j)
                        break
                      }
                    }
                  }}
                >
                  查看下一处偏差
                </button>
              )}
              {ok && (
                <a className="inline-link" href={practiceLink}>
                  换个条件，试着脱稿解释 →
                </a>
              )}
            </div>
          )}
          <h3>判断顺序</h3>
          {contract.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </div>
      </div>
      {run && <iframe hidden title={exercise?'复测沙箱':ranking?'排序复测沙箱':'排障复测沙箱'} ref={frame} sandbox="allow-scripts" srcDoc={run} />}
    </section>
  )
}
