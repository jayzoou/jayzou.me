import { ReadingLink } from './ReadingLink'
import { filterPath } from './retrievalPaths'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, RotateCcw } from 'lucide-react'
import { labels, practiceLink, projectLink, record, traceKey, type Verdict } from './rag'
import { readRecord, writeRecord } from './records'
import { History } from './RecordStatus'
import './diagnosis.css'

type Case = {
  title: string
  record: string[]
  verdict: Verdict
  evidence: number[]
  test: number
  why: string
  limit: string
}
const cases: Case[] = [
  {
    title: '普通页面和活动页都能整页交给客户端渲染吗？',
    record: [
      '第 1 名是普通页规则，第 2 名是活动页例外和白名单要求。其余三段与问题无关。',
      '当时的路由把五段的编号和原文一起放进 evidence。根据同版代码还原，没有独立抓包。',
      'HTTP 200。第 153 ms 收到来源，直到第 2937 ms 结束，正文增量仍为 0。',
      'finishReason = ' + record.finish + '，状态 truncated。输出上限 600，未记录实际用量。',
    ],
    verdict: 'length',
    evidence: [0, 3],
    test: 2,
    why: '默认规则和例外都在前两名。结束事件明确记录了长度限制，正文一字未出，所以本题检索命中、回答失败，引用无从评分。',
    limit:
      'HTTP 200 只能说明请求收到了响应。没有用量明细，无法判断预算具体花在哪。先固定五段资料、模型和提示词，只调输出上限，对比结束原因、正文和用量。增加候选数解决不了这次截断。',
  },
  {
    title: '同一份规范，为什么回答只说了普通页的规则？',
    record: [
      '候选第 1 名是普通页规则 A，第 2 名是活动页例外 B。两条都需要。',
      '模型请求快照里只有 A。拼接日志显示只取了第一段。',
      'HTTP 200，收到正文，页面显示了引用 [1]。',
      'finishReason = stop。回答只写了普通页的规则。',
    ],
    verdict: 'context',
    evidence: [0, 1],
    test: 1,
    why: 'B 已经进了候选，却没有出现在实际请求里。问题先出在组装请求这一步。模型正常结束也不会自动补上漏掉的资料。',
    limit:
      '固定候选与生成参数，只恢复 B。先核对请求是否多了这段，再看回答有没有保留白名单条件。继续扩大候选池不改变只取第一段的代码。',
  },
  {
    title: '页面同样没有正文，这次能确定原因吗？',
    record: [
      '规则 A 和例外 B 均在候选中。',
      '没有保存本次请求的 evidence，也找不到对应版本的组装代码。',
      'HTTP 200，来源已显示，随后浏览器断开。',
      '服务端的结束事件缺失，finishReason 未知，页面没有正文。',
    ],
    verdict: 'unknown',
    evidence: [1, 3],
    test: 3,
    why: '请求和结束事件各缺一段。只知道资料找到了，不能据空白页面断言请求完整或生成截断。',
    limit:
      '先按请求标识找实际传入的段落和服务端结束事件，再对齐浏览器断开时间。新跑的一轮只能提供对照，不能补写旧记录。',
  },
]
const stages = ['检索候选', '发给模型', '连接与正文', '结束事件']
const verdicts: Verdict[] = ['retrieval', 'context', 'length', 'unknown']
const checks = [
  '把候选从 5 条增加到 10 条',
  '只补回请求中遗漏的段落',
  '固定资料，只调整输出上限',
  '先补查请求和服务端结束记录',
]
type Answer = { picked: number[]; verdict?: Verdict; test?: number; checked?: boolean }
const empty: Answer = { picked: [] }
function passed(c: Case, a?: Answer) {
  return (
    !!a?.checked &&
    a.verdict === c.verdict &&
    a.test === c.test &&
    a.picked.length === 2 &&
    c.evidence.every((i) => a.picked.includes(i))
  )
}

export function Diagnosis() {
  const [i, open] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [stored, store] = useState(true)
  useEffect(() => {
    setAnswers(readRecord(traceKey, []))
    if (location.hash === '#diagnose') document.getElementById('diagnose')?.scrollIntoView()
  }, [])
  const c = cases[i]
  const a = answers[i] ?? empty
  const ok = passed(c, a)
  const correctPair = c.evidence.every((n) => a.picked.includes(n))
  function update(patch: Partial<Answer>, reset = false) {
    const next = cases.map((_, n) =>
      n === i ? (reset ? empty : { ...a, checked: false, ...patch }) : (answers[n] ?? empty),
    )
    setAnswers(next)
    store(writeRecord(traceKey, next, patch.checked ? 'diagnosis' : undefined))
  }
  return (
    <section className="diagnosis" id="diagnose" aria-label="RAG 故障定位">
      <div className="between">
        <span className="kicker">
          <i className="signal" />
          独立排障 · RAG
        </span>
        <span className="rd-count">{cases.filter((v, n) => passed(v, answers[n])).length} / 3 已核对</span>
      </div>
      <h2>资料找到了，回答却没出来</h2>
      <p>先看一次真实请求，再换两份记录。每次挑出最能区分原因的两条证据，判断最早能确认的问题。</p>
      <div className="rd-tabs" role="group" aria-label="选择排障记录">
        {['01　实测 Q08', '02　漏了例外', '03　同样空白'].map((name, n) => (
          <button key={name} aria-pressed={i === n} onClick={() => open(n)}>
            {name}
            {passed(cases[n], answers[n]) && <Check size={14} />}
          </button>
        ))}
      </div>
      <h3>{c.title}</h3>
      <p className="rd-meta">
        {i === 0
          ? 'Day 33 · 2026-12-16 · 原问题与段落已简写，保留原始观测值'
          : '教学模拟 · 沿用同一问题，记录不计入实测'}
      </p>
      <details className="rd-rules">
        <summary>查看这个项目的两条规范</summary>
        <p>A · 普通商品页保持 Server Component，交互放在叶子组件里。</p>
        <p>B · 只有活动目录下的大促落地页允许整页使用 Client Component，还必须登记到 CI 白名单。未登记会被构建拦截。</p>
      </details>
      <div className="rd-log">
        {c.record.map((line, n) => {
          const selected = a.picked.includes(n)
          return (
            <button
              key={n}
              aria-pressed={selected}
              onClick={() =>
                update({ picked: selected ? a.picked.filter((j) => j !== n) : [...a.picked.slice(-1), n] })
              }
            >
              <span>
                <i>{selected ? <Check size={14} /> : n + 1}</i>
                {stages[n]}
              </span>
              <span>{line}</span>
            </button>
          )
        })}
      </div>
      <div className="rd-meta">已选 {a.picked.length} / 2 条，选第三条会替换最早的一条。</div>
      <div className="rd-choices">
        <div>
          <h3>你会先查哪里？</h3>
          {verdicts.map((v) => (
            <button key={v} aria-pressed={a.verdict === v} onClick={() => update({ verdict: v })}>
              {labels[v]}
            </button>
          ))}
        </div>
        <div>
          <h3>下一步怎么验证？</h3>
          {checks.map((s, n) => (
            <button key={s} aria-pressed={a.test === n} onClick={() => update({ test: n })}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="actions">
        <button
          className="primary"
          disabled={a.picked.length !== 2 || !a.verdict || a.test === undefined}
          onClick={() => update({ checked: true })}
        >
          核对判断
        </button>
        <button className="quiet" onClick={() => update({}, true)}>
          <RotateCcw size={14} />
          重做这份
        </button>
      </div>
      {a.checked && (
        <div role="status" className={'rd-reason' + (ok ? ' pass' : '')}>
          <b>{ok ? '证据和判断一致' : '再对照一次'}</b>
          {ok ? (
            <>
              <p>{c.why}</p>
              <p>{c.limit}</p>
              {i === 0 && (
                <p>
                  当轮有资料可答的 8 题，必要证据全部进入前三，严格答对 6 题。另 2 道资料外的问题均正确拒答。Q08
                  的首段耗时没有值，不能记成 0。
                </p>
              )}
              {i < 2 && (
                <button
                  className="inline-link"
                  onClick={() => {
                    open(i + 1)
                    document.getElementById('diagnose')?.scrollIntoView()
                  }}
                >
                  换一份记录 <ArrowRight size={15} />
                </button>
              )}
            </>
          ) : (
            <p>
              {!correctPair
                ? [
                    '一条证据用来排除漏召回，另一条要能直接说明为什么停止。空白页面本身无法区分原因。',
                    '把候选和请求中的段落编号一一对应，找出第一次不一致的位置。',
                    '哪两处缺少记录，让你无法继续往下推断？',
                  ][i]
                : a.verdict !== c.verdict
                  ? '从你选的两条证据出发，哪一步已有直接记录？尚未记录的部分不能靠推测补齐。'
                  : '定位正确。再看你的复测能否只改变相关条件，或补上缺失的证据。'}
            </p>
          )}
        </div>
      )}
      <History recordKey={traceKey} />
      {!stored && <p role="alert">本次选择仅在当前页面有效。</p>}
      <div className="rd-next">
        <a className="primary" href={projectLink}>
          主实作 · 动手写排障函数 <ArrowRight size={16} />
        </a>
        <a className="inline-link" href={practiceLink}>
          闭卷练一题 · 入模证据
        </a>
        <a className="inline-link" href={filterPath}>下一步 · 用实测检查检索阈值</a>
        <ReadingLink className="quiet" route="diagnosis">
          回看博客评测 <ArrowUpRight size={15} />
        </ReadingLink>
      </div>
    </section>
  )
}
