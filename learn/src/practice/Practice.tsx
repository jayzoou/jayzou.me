import { publicEdition, storageKey } from '../edition'
import { personalRecords } from '../records'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BookOpen, Check, ChevronRight, Clock3, Inbox, Plus, Search, Star, X } from 'lucide-react'
import { definition, matches, normalizeUnit, resolveUnit } from './links'
import { UnitOptions } from './UnitOptions'
import bank from './bank.json'
import { getError, personal, request, read, remember, storageNotice } from './api'
import { areas, day, due, getIndex, offline, verdicts, weak, type Index, type Row } from './store'
import { Organize } from './Organize'
import { inspectTitles } from './duplicate'
import { Editor } from './Editor'
import { PlanBoard } from './PlanBoard'
import { boardPath, planKey } from './plan'
import { Today } from './Today'
import { useToday } from './useToday'
import './practice.css'
import './rounds.css'

function Importer({
  subjectId,
  rows,
  close,
  done,
}: {
  subjectId: string
  rows: Row[]
  close: () => void
  done: (id: string, first?: string) => void
}) {
  const [text, setText] = useState('')
  const [kept, keep] = useState<string[]>([])
  const candidates = inspectTitles(text, rows)
  const titles = candidates.filter((c) => !c.exact && (!c.possible || kept.includes(c.id))).map((c) => c.title)
  const [subject, toggle] = useState(false)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    wait(true)
    warn('')
    try {
      if (subject) {
        const r = await request<{ subject: { id: string } }>('/api/subjects', 'POST', data)
        done(r.subject.id)
      } else {
        if (!titles.length || candidates.length > 30) throw Error('请选择 1 到 30 道新题。')
        const r = await request<{ questions: Row[] }>('/api/questions', 'POST', { ...data, subjectId, titles })
        done(subjectId, r.questions[0].id)
      }
    } catch (e) {
      warn(getError(e))
    } finally {
      wait(false)
    }
  }
  return (
    <form className="entry-add" onSubmit={submit}>
      <div className="between">
        <h3>{subject ? '新增科目' : '导入练习'}</h3>
        <button aria-label="取消" type="button" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {subject ? (
        <label>
          科目名称
          <input required name="name" maxLength={40} />
        </label>
      ) : (
        <>
          <label>
            学习分组
            <input required name="day" maxLength={40} placeholder="如 Day 2" />
          </label>
          <label>
            方向
            <select name="area">
              <option value="">暂不分类</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            题目，每行一道，最多 30 道
            <textarea
              name="titles"
              required
              rows={4}
              maxLength={7600}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                keep([])
              }}
            />
          </label>
          {candidates.length > 0 && (
            <div className="import-preview">
              <strong>
                将导入 {titles.length} 题 · 重复 {candidates.filter((c) => c.exact).length} · 相似{' '}
                {candidates.filter((c) => c.possible).length}
              </strong>
              {candidates.length > 30 && <p role="alert">一次最多 30 题，请分批导入。</p>}
              {candidates.map((c) =>
                c.exact ? (
                  <p key={c.id}>跳过重复 · {c.title}</p>
                ) : c.possible ? (
                  <label key={c.id}>
                    <input
                      type="checkbox"
                      checked={kept.includes(c.id)}
                      onChange={(e) => keep(e.target.checked ? [...kept, c.id] : kept.filter((id) => id !== c.id))}
                    />
                    仍然导入「{c.title}」<br />
                    相似题 · {c.possible}
                  </label>
                ) : null,
              )}
            </div>
          )}
          <label>
            来源链接（可选）
            <input type="url" name="source" maxLength={2000} />
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="p-actions">
        <button className="primary" disabled={busy || (!subject && (!titles.length || candidates.length > 30))}>
          {subject ? '保存科目' : '确认导入'}
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setText('')
            keep([])
            toggle(!subject)
            warn('')
          }}
        >
          {subject ? '返回导入' : '新增科目'}
        </button>
      </div>
    </form>
  )
}

const filters = ['全部', '今日复习', '待复习', '薄弱题', '收藏', '未答', '已答']
export function Practice({ embedded, lesson }: { embedded?: string; lesson?: string }) {
  const [board, setBoard] = useState('')
  const [origin, setOrigin] = useState('')
  const [index, setIndex] = useState<Index>(() => offline(true))
  const [ready, setReady] = useState(false)
  const [error, warn] = useState('')
  const [expanded, expand] = useState(false)
  const [lastId, keep] = useState('')
  const [associate, linkTo] = useState('')
  const [autoChat, chat] = useState(false)
  const [filter, setFilter] = useState('全部')
  const [search, query] = useState('')
  const [subjectId, setSubject] = useState('frontend-ai')
  const [area, setArea] = useState('')
  const [task, setTask] = useState('')
  const [unavailable, block] = useState(false)
  const [failed, fail] = useState(false)
  const [unit, setUnit] = useState('')
  const [group, setGroup] = useState('')
  const [chosen, select] = useState(embedded ?? '')
  const [blind, setBlind] = useState(true)
  const [pin, setPin] = useState<{ id: string; scope: string; nextId?: string }>()
  const [organizing, organize] = useState(false)
  const [sorted, notice] = useState(0)
  const [batch, refreshEditor] = useState(0)
  const [adding, toggle] = useState(false)
  const [refresh, refreshList] = useState(0)
  const reload = () => refreshList((n) => n + 1)
  useEffect(() => {
    if (embedded) return
    const params = new URLSearchParams(location.search)
    if (params.has('plan')) {
      const key = params.get('plan')!
      setBoard(key === 'all' ? key : planKey(key) ?? 'unknown')
      return
    }
    if (params.has('fromPlan')) setOrigin(planKey(params.get('fromPlan')!) ?? 'all')
    setBlind(params.get('mode') !== 'edit')
    if (params.get('mode') === 'edit') expand(true)
    if (params.get('review')) {
      setFilter('今日复习')
      setSubject('')
    }
    if (params.get('associate')) linkTo(params.get('associate')!)
    if (params.get('unit')) setUnit(normalizeUnit(params.get('unit')!))
    if (params.get('task')) setTask(params.get('task')!)
    if (!publicEdition && params.has('chat')) chat(true)
    if (params.has('subject')) setSubject(params.get('subject')!)
  }, [embedded])
  useEffect(() => {
    let alive = true
    void getIndex()
      .then((data) => {
        if (alive) {
          fail(false)
          if (!embedded && !refresh) {
            const params = new URLSearchParams(location.search)
            const requested = params.get('id')
            if (params.has('fromPlan') && !params.has('plan')) {
              // The board selects an actual record. Never fall back to a standard
              // alias, another due question or a browser copy after a store change.
              const match = data.questions.find(q => q.id === requested && q.subjectId === (params.get('subject') ?? 'frontend-ai'))
              const via = match?.browserOnly || data.aiMode === 'static' ? 'browser' : 'personal'
              if (match && !match.retired && via === params.get('via') && (!params.get('review') || due(match)) &&
                  !params.has('unit') && !params.has('task') && !params.has('today')) select(match.id)
              else block(true)
            } else if (requested && !params.has('plan')) {
              const match = bank.some(q => q.id === requested)
                ? data.questions.find(q => definition(q)?.contentId === requested)
                : data.questions.find(q => q.id === requested)
              if (match && matches(match, normalizeUnit(params.get('unit') ?? ''), params.get('task') ?? '')) select(match.id)
              else block(true)
            }
          }
          setIndex(data)
          warn(storageNotice())
        }
      })
      .catch((error) => {
        if (alive) {
          fail(true)
          warn(getError(error) + ' 原记录保留，请核对题库后重新连接。')
        }
      })
      .finally(() => {
        if (alive) setReady(true)
      })
    return () => {
      alive = false
    }
  }, [refresh, embedded])
  useEffect(() => {
    if (!board) return
    const sync = () => refreshList(n => n + 1)
    const restore = (event: PageTransitionEvent) => { if (event.persisted) sync() }
    const update = (event: StorageEvent) => { if (event.key?.startsWith(storageKey('jay.practice.v1.'))) sync() }
    window.addEventListener('pageshow', restore)
    window.addEventListener('focus', sync)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('focus', sync)
      window.removeEventListener('storage', update)
    }
  }, [board])
  const subjectRows = index.questions.filter((q) => !subjectId || q.subjectId === subjectId)
  const rows = subjectRows.filter(q => matches(q, unit, task))
  const personalKey = 'jay.drill.' + (index.aiMode === 'static' ? 'browser' : 'personal') + '.' + subjectId +
    (unit || task ? '.scope.' + JSON.stringify([unit, task]) : '')
  const today = useToday(personalKey + '.today', rows, ready && !failed && !embedded && !board)
  const active = today.current
  const last =
    rows.find((q) => q.id === lastId) ?? rows.filter((q) => q.sessionAt).sort((a, b) => b.sessionAt! - a.sessionAt!)[0]
  useEffect(() => {
    if (ready && !failed && !embedded) keep(read(personalKey + '.last', ''))
  }, [personalKey, ready, failed, embedded])
  const related = embedded ? index.questions.filter((q) => matches(q, lesson ?? '')) : []
  const unassigned = subjectRows.filter((q) => !q.area)
  const readyRows = rows
    .filter((q) => (area === 'unset' ? !q.area : !area || q.area === area))
    .filter((q) => !group || q.day === group)
  const groups = [...new Set(rows.map((q) => q.day))]
  const results = readyRows
    .filter((q) => [q.title, q.topic, q.day].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .filter(
      (q) =>
        filter === '全部' ||
        (filter === '收藏' && q.favorite) ||
        (filter === '今日复习' && due(q)) ||
        (filter === '待复习' && q.reviewAt !== null) ||
        (filter === '薄弱题' && weak(q)) ||
        (filter === '未答' && !q.answered) ||
        (filter === '已答' && q.answered),
    )
  if (filter.includes('复习')) results.sort((a, b) => (a.reviewAt ?? 0) - (b.reviewAt ?? 0))
  const scope = JSON.stringify([subjectId, filter, search, area, unit, task, group])
  const pinned = pin?.scope === scope ? pin : undefined
  const current = unavailable ? undefined :
    today.current ??
    (embedded
      ? (related.find((q) => q.id === chosen) ?? related.find((q) => q.id === embedded) ?? related[0])
      : (subjectRows.find((q) => q.id === pinned?.id) ?? results.find((q) => q.id === chosen) ?? results[0]))
  const position = current ? results.indexOf(current) : -1
  const pending = today.picks.find((q) => q.id !== current?.id && !today.done.includes(q.id))
  const next = today.current
    ? rows.find((r) => r.id === pending?.id)
    : position < 0
      ? (results.find((q) => q.id === pinned?.nextId) ?? results[0])
      : (results[position + 1] ?? (results.length > 1 ? results[0] : undefined))
  useEffect(() => {
    setPin(undefined)
  }, [scope])
  useEffect(() => {
    if (
      !embedded &&
      ready &&
      new URLSearchParams(location.search).has('id') &&
      matchMedia('(max-width: 760px)').matches
    )
      document.getElementById('answer-pane')?.scrollIntoView()
  }, [embedded, ready])
  const remote = !publicEdition && index.aiMode !== 'static'
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const pane = list.current
    const active = pane?.querySelector<HTMLElement>('button[aria-pressed="true"]')
    if (!pane || !active) return
    const keepVisible = () => {
      const bounds = pane.getBoundingClientRect(),
        target = active.getBoundingClientRect()
      if (target.left < bounds.left || target.right > bounds.right) pane.scrollLeft += target.left - bounds.left
      if (target.top < bounds.top || target.bottom > bounds.bottom) pane.scrollTop += target.top - bounds.top
    }
    keepVisible()
    window.addEventListener('resize', keepVisible)
    return () => window.removeEventListener('resize', keepVisible)
  }, [current?.id, ready])
  const answered = rows.filter((q) => q.answered).length
  useEffect(() => {
    if (embedded || board || !ready || failed || unavailable) return
    const params = new URLSearchParams()
    if (current) params.set('id', current.id)
    params.set('mode', blind ? 'blind' : 'edit')
    if (active) params.set('today', '1')
    if (origin && current && !active && !unit && !task) {
      params.set('fromPlan', origin)
      params.set('via', current.browserOnly || !remote ? 'browser' : 'personal')
    }
    if (unit) params.set('unit', unit)
    if (task) params.set('task', task)
    if (associate) params.set('associate', associate)
    if (autoChat) params.set('chat', '1')
    if (subjectId !== 'frontend-ai' || filter === '今日复习') params.set('subject', subjectId)
    if (filter === '今日复习') params.set('review', '1')
    history.replaceState(null, '', '/practice/' + (params.size ? '?' + params : ''))
  }, [embedded, ready, current, subjectId, filter, blind, autoChat, active, associate, unit, task, failed, unavailable, board, origin, remote])
  function start(id: string) {
    block(false)
    setPin(undefined)
    setBlind(true)
    chat(false)
    select(id)
    today.start(id)
    window.scrollTo(0, 0)
  }
  function rememberLast() {
    if (current && !embedded) {
      keep(current.id)
      remember(personalKey + '.last', current.id)
    }
  }
  function reset() {
    block(false)
    chat(false)
    today.exit()
    setPin(undefined)
    setFilter('全部')
    setArea('')
    setUnit('')
    setTask('')
    setGroup('')
    query('')
    select('')
  }
  function choose(q: Row) {
    block(false)
    setPin(undefined)
    select(q.id)
    chat(false)
    if (embedded) setBlind(true)
    else {
      keep(q.id)
      remember(personalKey + '.last', q.id)
    }

    if (matchMedia('(max-width: 760px)').matches) document.getElementById('answer-pane')?.scrollIntoView()
  }
  if (failed || (ready && !remote && personalRecords()))
    return <p role="alert">{error} <button onClick={reload}>重新连接</button></p>
  if (board) return ready ? <PlanBoard index={index} view={board} /> : <p role="status">正在读取计划…</p>
  const reviewed = Boolean(active ? due(active) && !today.done.includes(active.id) : filter.includes('复习'))
  return (
    <div className={'practice' + (embedded ? ' embedded' : active ? ' in-drill' : '')}>
      {!embedded && !active && (
        <div className="practice-head">
          <div>
            <div className="kicker">
              <i className="signal" />
              {!ready
                ? '面试准备'
                : remote
                  ? '个人学习 · ' + (index.aiMode === 'live' ? '实时助教' : '离线模拟')
                  : '独立练习 · 浏览器保存'}
            </div>
            <h1>面试练习</h1>
            <a className="inline-link" href={boardPath(origin || 'all')}>{origin ? '返回学习计划' : '学习计划与专项'}</a>
          </div>
          <div className="stats">
            <button onClick={() => setFilter('已答')}>
              <span>已作答</span>
              <b>
                {answered}
                <small> / {rows.length}</small>
              </b>
            </button>
            <button onClick={() => setFilter('薄弱题')}>
              <span>薄弱题</span>
              <b>{rows.filter(weak).length}</b>
            </button>
            <button onClick={() => setFilter('今日复习')}>
              <span>今日复习</span>
              <b>{rows.filter(due).length}</b>
            </button>
          </div>
        </div>
      )}
      {task && <p className="p-feedback">实作筛选 · {task} <button className="quiet" onClick={reset}>查看全部实作</button></p>}
      {unavailable && <p role="alert">原题已停用或不在当前范围，请从题库重新选择。{origin && '题目来源或到期状态可能已变化，请返回计划核对。'}</p>}
      {error && (
        <p role="alert">
          {error} <button onClick={reload}>重新连接</button>
        </p>
      )}
      {ready && !embedded && !active && (
        <Today
          today={today}
          rows={rows}
          start={start}
          last={last}
          resume={() => {
            if (!last) return
            reset()
            choose(last)
            setBlind(true)
            if (due(last)) setFilter('今日复习')
            chat(read('jay.interview.active.' + last.id, Boolean(last.sessionAt)))
          }}
        />
      )}
      {active && today.lost && <p role="alert">本组进度已变化或无法保存，仅保留在当前页面。请刷新核对。</p>}
      {active && (
        <div className="drill-top between">
          <b>
            今日练习 · {today.done.length} / {today.picks.length}
          </b>
          <button
            className="inline-link"
            onClick={() => {
              today.exit()
              setBlind(true)
              chat(false)
            }}
          >
            结束练习
          </button>
        </div>
      )}
      {embedded && related.length > 1 && (
        <details className="related-questions">
          <summary>本节另外 {related.length - 1} 题</summary>
          {related
            .filter((q) => q !== current)
            .map((q) => (
              <button
                className="quiet"
                key={q.id}
                onClick={(e) => {
                  e.currentTarget.closest('details')!.open = false
                  choose(q)
                }}
              >
                {q.title}
              </button>
            ))}
        </details>
      )}
      <div className="practice-body">
        {!embedded && !active && (
          <aside className={'question-bank' + (expanded ? ' show-filters' : '')}>
            <button className="mobile-bank between" aria-expanded={expanded} onClick={() => expand(!expanded)}>
              {publicEdition ? '筛选题目' : '筛选与导入'} · {results.length} 道题 <span>{expanded ? '收起' : '展开'}</span>
            </button>
            <div className="between">
              <select
                aria-label="科目"
                value={subjectId}
                onChange={(e) => {
                  notice(0)
                  setSubject(e.target.value)
                  toggle(false)
                  reset()
                }}
              >
                <option value="">全部科目</option>
                {index.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {remote && (
                <button
                  className="inline-link"
                  disabled={!subjectId}
                  title={subjectId ? '导入' : '先选择一个科目'}
                  onClick={() => toggle(!adding)}
                >
                  <Plus size={16} />
                  导入
                </button>
              )}
            </div>
            {!publicEdition && adding && (
              <Importer
                rows={subjectRows}
                subjectId={subjectId}
                close={() => toggle(false)}
                done={(id, first) => {
                  toggle(false)
                  reset()
                  setSubject(id)
                  select(first ?? '')
                  reload()
                }}
              />
            )}
            {remote && (
              <div className="between organize-bar">
                <button
                  className="quiet"
                  aria-pressed={area === 'unset'}
                  onClick={() => {
                    reset()
                    setArea(area === 'unset' ? '' : 'unset')
                  }}
                >
                  未分类 {unassigned.length}
                </button>
                <button className="inline-link" disabled={!unassigned.length} onClick={() => organize(true)}>
                  批量归类
                </button>
              </div>
            )}
            {!publicEdition && organizing && (
              <Organize
                rows={unassigned}
                close={() => organize(false)}
                done={(n) => {
                  organize(false)
                  notice(n)
                  refreshEditor((v) => v + 1)
                  reload()
                }}
              />
            )}
            {sorted > 0 && (
              <small role="status" className="mint">
                已归类 {sorted} 题，答案和面试记录保留。
              </small>
            )}
            <label className="query">
              <Search size={16} />
              <input
                type="search"
                placeholder="搜索题目或知识点"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            <div className="p-filters">
              <select aria-label="方向" value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">全部方向</option>
                <option value="unset">未分类（{unassigned.length}）</option>
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <select aria-label="练习状态" value={filter} onChange={(e) => setFilter(e.target.value)}>
                {filters.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <select aria-label="课节" value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="">全部课节</option>
                {unit && !resolveUnit(unit) && <option value={unit}>未知课节 · {unit}</option>}
                <UnitOptions />
              </select>
              <select aria-label="分组" value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="">全部分组</option>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </div>
            <div className="between p-count">
              <span>{results.length} 道题</span>
              <button onClick={reset}>重置筛选</button>
            </div>
            <div className="p-rows" ref={list}>
              {results.map((q) => (
                <button key={q.id} aria-pressed={q === current} onClick={() => choose(q)}>
                  <span className={q.answered ? 'q-tick done' : 'q-tick'}>{q.answered && <Check size={12} />}</span>
                  <span>
                    <small>
                      {q.day} · {q.verdict ? verdicts[q.verdict] : q.topic}{' '}
                      {q.reviewAt !== null && (
                        <span className="amber">
                          <Clock3 size={12} /> {due(q) ? '到期' : day(q.reviewAt)}
                        </span>
                      )}
                    </small>
                    {q.title}
                  </span>
                  {q.favorite ? <Star className="amber" size={15} /> : <ChevronRight size={15} />}
                </button>
              ))}
            </div>
          </aside>
        )}
        <div id="answer-pane">
          {!ready ? (
            <p role="status">正在读取练习…</p>
          ) : current ? (
            <>
              {!embedded && (
                <div className="between practice-step">
                  <small role="status">
                    {active
                      ? '第 ' +
                        (today.picks.findIndex((i) => i.id === active.id) + 1) +
                        ' 题 · ' +
                        (today.done.includes(active.id) ? '已练' : today.picks.find((i) => i.id === active.id)?.reason)
                      : position < 0
                        ? '当前题已移出筛选结果，仍可继续练习'
                        : '第 ' + (position + 1) + ' / ' + results.length + ' 题'}
                  </small>
                  {active && !today.done.includes(active.id) && rows.length > today.picks.length && (
                    <button
                      className="quiet"
                      onClick={() => {
                        chat(false)
                        setBlind(true)
                        today.swap(active.id)
                      }}
                    >
                      换一题
                    </button>
                  )}
                  {!active && reviewed && (
                    <button
                      className="quiet"
                      onClick={() => {
                        reset()
                        setBlind(true)
                      }}
                    >
                      结束复习
                    </button>
                  )}
                  {next && (!active || today.done.includes(active.id)) && (
                    <button className="inline-link" onClick={() => (active ? start(next.id) : choose(next))}>
                      下一题 <ChevronRight size={15} />
                    </button>
                  )}
                </div>
              )}
              {current.browserOnly && <p className="mint">本题尚未同步到个人库，作答与复练只保存在当前浏览器。</p>}
              <Editor
                key={(current.browserOnly ? 'browser' : index.aiMode) + current.id + filter + batch + Boolean(active)}
                onPractice={rememberLast}
                associate={associate}
                autoChat={autoChat}
                onChat={(v) => {
                  chat(v)
                  if (!embedded && v) rememberLast()
                }}
                complete={() => {
                  rememberLast()
                  today.finish(current.id)
                }}
                id={current.id}
                mode={current.browserOnly ? 'static' : index.aiMode}
                blind={blind}
                setBlind={setBlind}
                reload={() => {
                  if (!embedded) setPin({ id: current.id, scope, nextId: next?.id })
                  reload()
                }}
                review={reviewed}
                fromPlan={origin}
                embedded={!!embedded}
              />
              {active && today.done.includes(active.id) && (
                <div className="drill-bottom between">
                  <strong className="mint">{next ? '本题已记录' : '本组已完成'}</strong>
                  {next ? (
                    <button className="primary" onClick={() => start(next.id)}>
                      练下一题 <ChevronRight size={15} />
                    </button>
                  ) : (
                    <button
                      className="primary"
                      onClick={() => {
                        today.exit()
                        chat(false)
                        setBlind(true)
                      }}
                    >
                      完成并返回题库
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="empty-practice">
              <Inbox size={31} />
              <h2>{filter === '今日复习' ? '当前没有到期题' : '没有匹配的题目'}</h2>
              <button className="outline" onClick={reset}>
                <BookOpen size={16} />
                查看全部练习
              </button>
            </div>
          )}
        </div>
      </div>
      {!remote && ready && !personal() && (
        <p className="p-foot">独立练习保存在当前浏览器。{!publicEdition && '个人版另可导入题目、请 AI 检查答案和模拟面试。'}</p>
      )}
    </div>
  )
}
