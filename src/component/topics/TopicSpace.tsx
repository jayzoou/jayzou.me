import { Box, ChevronDown, Pause, Pin, Play, Plus } from 'lucide-react'
import { useContext, useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { articleTopics, methodIds, topicIds, topicMap } from '../../content/catalog'
import { projects } from '../../content/projectGroups'
import { projectPath } from '../../content/projects'
import {
  initial, isTopic, matchesTopics, rank, readSelection, relatedTopics, spaceParams, topicName, weight,
  visibleAxes, type FilterId, type Selection,
} from '../../lib/articleTopics'
import { ExploreActive } from '../../lib/explore/entry'
import ArticleRows from '../ArticleRows'
import SpaceSurface from './SpaceSurface'
import s from './TopicSpace.module.css'

// Browser Back can return to an unpinned preview.
const visits = new Map<string, Selection>()

function topic(id: FilterId): Selection {
  return { kind: 'topic', ids: [id] }
}

function keyOf(selection: Selection) {
  return spaceParams('', selection).toString()
}

function labelFor(selection: Selection) {
  if (selection.kind === 'near') return '相关文章'
  return selection.ids.map(topicName).join(selection.kind === 'mix' ? ' ↔ ' : ' × ')
}

function Explanation({ selection, hits }: { selection: Selection; hits: ReturnType<typeof rank> }) {
  return <details className={s.why}>
    <summary>为什么相关？</summary>
    {selection.kind === 'near' ? <>
      <p>只计算技术话题权重的余弦相似度，最多推荐两篇有共同技术话题的文章。研究方法和搜索词不参与计算。</p>
      {hits.length === 1 && <p>目前还没有其他文章和它共享话题。</p>}
      {hits.slice(1).map(hit => <p key={hit.id}>{hit.label} · {hit.reason}，相似度 {hit.score.toFixed(2)}</p>)}
    </> : selection.kind === 'mix' ? <>
      <p>两项话题权重分别乘以各自的比重，再相加。只取正分的前三篇。同分时先看左侧权重，再按目录顺序排列。</p>
      {hits.map(hit => <p key={hit.id}>{hit.label} · {weight(hit, selection.ids[0])} × {100 - selection.percent}% + {weight(hit, selection.ids[1])} × {selection.percent}% = <b>{hit.score}</b></p>)}
    </> : <>
      <p>{selection.ids.length === 2 ? '只保留同时满足两个条件的文章，按两项权重之和排序。' : '按所选条件的权重从高到低列出全部文章。'}同分时优先展示首页精选，再按目录顺序排列。</p>
      {hits.map(hit => <p key={hit.id}>{hit.label} · {selection.ids.map(id => topicName(id) + ' ' + weight(hit, id)).join(' + ')}</p>)}
    </>}
    <p>话题和方法分别标注。3 是核心，2 是重点，1 是延伸。连线表示话题在结果中共同出现，位置不影响排序。</p>
    <Link to="/inside/?spot=vectors">本站幕后 · 动手算一次话题排名 →</Link>
  </details>
}

export default function TopicSpace({ ready }: { ready: boolean }) {
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [preview, setPreview] = useState(() => visits.get(location.key) ?? initial)
  const [drag, setDrag] = useState<Selection>()
  const exploring = useContext(ExploreActive)
  const [paused, setPaused] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [methods, setMethods] = useState(false)
  const [browsing, setBrowsing] = useState(false)
  const browseId = useId()
  const browseButton = useRef<HTMLButtonElement>(null)
  const combineId = useId()
  const hintId = useId()
  const timer = useRef<number>(undefined)
  const pending = useRef<string>('')
  const sky = useRef<HTMLDivElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const revealTitle = useRef(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const locked = ready ? readSelection(params) : undefined
  const selection = drag ?? locked ?? preview
  const fixed = !!(drag || locked)
  const ids = selection.kind === 'near' ? [selection.point.primary] : selection.ids
  const axes = visibleAxes(selection)
  const directionIds = axes.flat()
  const label = labelFor(selection)
  const hits = rank(selection)
  const related = selection.kind === 'topic' && ids.length === 1 ? relatedTopics(ids[0]) : []
  const technical = related.filter(isTopic)
  const approaches = related.filter(id => !isTopic(id))
  const showMethods = !technical.length || (methods && approaches.length > 0)
  const mainId = ids.length === 1 ? ids[0] : hits[0]?.primary
  const projectId = mainId && isTopic(mainId) && selection.kind !== 'mix' ? articleTopics[mainId].project : null
  const project = projects.find(p => p.id === projectId)
  const search = spaceParams(location.search, selection)
  const near = selection.kind === 'near' ? selection.point : undefined

  function cancel() {
    window.clearTimeout(timer.current)
    pending.current = ''
  }
  useEffect(() => cancel, [])

  // After an explicit selection keep the map visible. Only move the missing
  // part of the first title into view, never scroll on hover or during a drag.
  useEffect(() => {
    if (!revealTitle.current) return
    revealTitle.current = false
    if (!matchMedia('(max-width: 740px)').matches) return
    const title = results.current?.querySelector('h3')
    if (title && title.getBoundingClientRect().bottom > window.innerHeight) {
      title.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [location.key])

  function choose(next: Selection, focus = false, release = false) {
    cancel()
    revealTitle.current = !release
    setDrag(undefined)
    setExpanded(false)
    setBrowsing(false)
    setMethods(false)
    setPreview(next)
    setParams(spaceParams(location.search, release ? undefined : next), { replace: true, preventScrollReset: true, flushSync: true })
    if (focus) {
      const id = next.kind === 'near' ? next.point.primary : next.ids[0]
      const button = sky.current?.querySelector<HTMLButtonElement>('[data-topic="' + id + '"]')
      const control = button ?? browseButton.current
      control?.focus({ preventScroll: true })
    }
  }

  function pick(next: Selection, focus = false) {
    choose(next, focus, fixed && keyOf(next) === keyOf(selection))
  }

  function underPointer(event: MouseEvent<HTMLDivElement>): Selection | undefined {
    const field = event.currentTarget
    const rect = field.getBoundingClientRect()
    pointer.current = { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 }
    const control = event.target instanceof Element ? event.target.closest('button, input') : null
    if (event.type === 'pointermove' && (fixed || expanded || browsing)) return
    if (control) {
      const id = [...topicIds, ...directionIds].find(id => id === control.getAttribute('data-topic'))
      return id && topic(id)
    }
    // A tap between a satellite and a slider endpoint selects their intersection.
    const distance = (node: HTMLElement) => {
      const box = node.getBoundingClientRect()
      return Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2)
    }
    const closest = (selector: string) => Array.from(field.querySelectorAll<HTMLButtonElement>(selector),
      node => ({ node, distance: distance(node) })).sort((a, b) => a.distance - b.distance)[0]
    const a = closest('[data-orbit]')
    const b = closest('[data-topic]:not([data-orbit])')
    if (!a || !b) return
    const outer = topicIds.find(id => id === a.node.dataset.topic)
    const id = directionIds.find(id => id === b.node.dataset.topic)
    if (!outer || !id || !matchesTopics([outer, id]).length) return
    if (Math.abs(a.distance - b.distance) < 16 && a.distance < rect.height * .27) {
      return { kind: 'topic', ids: [outer, id] }
    }
  }

  function hover(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.buttons) return
    const next = underPointer(event)
    if (!next || keyOf(next) === keyOf(selection)) return cancel()
    const key = keyOf(next)
    if (key === pending.current) return
    cancel()
    pending.current = key
    timer.current = window.setTimeout(() => { setMethods(false); setPreview(next) }, 145)
  }

  function focusPreview(next: Selection) {
    if (!fixed && !expanded && !browsing && document.activeElement?.matches(':focus-visible')) {
      cancel()
      setMethods(false)
      setPreview(next)
    }
  }

  function leave() {
    pointer.current = null
    cancel()
  }

  function topicButton(id: FilterId, orbit = false) {
    const active = !near && ids.includes(id)
    const lit = hits.some(row => weight(row, id))
    return <button type="button" key={id} className={orbit ? s.point : s.direction}
      data-topic={id} data-orbit={orbit || undefined} data-active={active || undefined}
      data-lit={lit || undefined} data-related={near && weight(near, id) > 0 || undefined}
      aria-pressed={fixed && active} aria-label={topicName(id) + '，' + matchesTopics([id]).length + ' 篇'}
      onFocus={() => focusPreview(topic(id))} onClick={() => pick(topic(id))}>
      <span>{topicName(id)}</span><i aria-hidden />
    </button>
  }

  function filterGroup(name: string, options: FilterId[]) {
    return <div role="group" aria-label={name}>
      <strong>{name}</strong>
      {options.map(id => <button key={id} type="button" aria-pressed={selection.kind === 'topic' && ids.includes(id)}
        onClick={() => choose(topic(id), true)}>{topicName(id)} <small>{matchesTopics([id]).length}</small></button>)}
    </div>
  }

  return <section className={s.space} aria-label="话题空间" data-paused={paused || exploring || undefined}
    onKeyDown={event => {
      if (event.key !== 'Escape') return
      if (browsing) {
        setBrowsing(false)
        browseButton.current?.focus()
      } else if (expanded) {
        setExpanded(false)
        toggle.current?.focus({ preventScroll: true })
      } else if (fixed) choose(selection, true, true)
    }}>
    <div className={s.sky} role="group" aria-label="文章话题" aria-describedby={hintId} ref={sky}
      onPointerMove={hover} onPointerLeave={leave} onPointerCancel={leave}
      onClick={event => {
        if (event.target instanceof Element && event.target.closest('button, input')) return
        const next = underPointer(event)
        if (next) pick(next, true)
      }}>
      <SpaceSurface sky={sky} paused={paused || exploring} pointer={pointer} selection={selection} hits={hits} />
      <div className={s.north}>{topicMap.north.map(id => topicButton(id, true))}</div>
      {axes.map(([a, b], index) => {
        const moving = selection.kind === 'mix' && selection.ids[0] === a
        const value = moving ? selection.percent : ids.includes(a) === ids.includes(b) || near ? 50 : ids.includes(a) ? 0 : 100
        const mix = (percent: number): Selection => ({ kind: 'mix', ids: [a, b], percent })
        return <div key={a} className={s.axis} data-active={moving || !near && (ids.includes(a) || ids.includes(b)) || undefined}>
          {topicButton(a)}
          <div className={s.rail}>
            <input type="range" min="0" max="100" step="1" value={value} data-axis={index}
              aria-label={'调整' + topicName(a) + '与' + topicName(b) + '的比重'}
              aria-valuetext={topicName(a) + ' ' + (100 - value) + '%，' + topicName(b) + ' ' + value + '%'}
              onPointerDown={event => {
                cancel()
                event.currentTarget.setPointerCapture(event.pointerId)
                setDrag(mix(value))
              }}
              onPointerCancel={() => setDrag(undefined)}
              onPointerUp={event => choose(mix(event.currentTarget.valueAsNumber))}
              onChange={event => {
                const next = mix(event.currentTarget.valueAsNumber)
                if (drag) setDrag(next)
                else choose(next)
              }}
            />
            {moving && <span className={s.ratio} aria-hidden><span>{100 - value}%</span><span>{value}%</span></span>}
          </div>
          {topicButton(b)}
        </div>
      })}
      <div className={s.south}>{topicMap.south.map(id => topicButton(id, true))}</div>
    </div>

    <div className={s.legend}>
      {selection.kind === 'mix' ? <span className={s.order} aria-live="polite">
        排序 · {hits[0]?.score} 分 <strong>{hits[0]?.label}</strong>
      </span> : <span className={s.hint}><span>点话题找文章</span><span>拖动调比重</span></span>}
      <button ref={browseButton} type="button" className={s.browse} aria-expanded={browsing} aria-controls={browseId}
        onClick={() => { cancel(); setExpanded(false); setBrowsing(!browsing) }}>全部话题<ChevronDown size={14} aria-hidden /></button>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? '播放空间动画' : '暂停空间动画'}>
        {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
      </button>
    </div>
    <div id={browseId} className={s.directory} hidden={!browsing}>
      {filterGroup('技术话题', topicIds)}
      {filterGroup('研究与实践', methodIds)}
    </div>
    <span id={hintId} className="sr-only">悬停或聚焦预览，点按固定，再次点按或按 Esc 取消固定。拖动两词之间的光标或用方向键调整比重。</span>

    <div className={s.reading} onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest('a') && !fixed) {
        visits.set(location.key, selection)
        if (visits.size > 32) visits.delete(visits.keys().next().value!)
      }
    }}>
      <div className={s.toolbar}>
        <div className={s.head}>
          <h2>{label}</h2>
          <span>{near ? hits.length > 1 ? '推荐 ' + (hits.length - 1) + ' 篇' : '暂无推荐' : (selection.kind === 'mix' ? '前 ' : '') + hits.length + ' 篇'}</span>
          <button type="button" onClick={() => pick(selection, true)} aria-pressed={fixed}
            aria-label={fixed ? '取消固定' : '固定话题'} title={fixed ? '取消固定' : '固定话题'}>
            <Pin size={16} aria-hidden fill={fixed ? 'currentColor' : 'none'} />
          </button>
        </div>
        {selection.kind === 'mix' ? <button type="button" className={s.both}
          onClick={() => choose({ kind: 'topic', ids: [...ids] }, true)}>只看交集 · {matchesTopics(ids).length}</button>
          : near ? <div className={s.tags}>
            {topicIds.filter(id => weight(near, id) > 0).map(id =>
              <button type="button" key={id} onClick={() => choose(topic(id), true)}>看{topicName(id)} →</button>)}
          </div> : (ids.length > 1 || related.length > 0) && <>
            <button type="button" ref={toggle} className={s.toggle} aria-expanded={expanded} aria-controls={combineId}
              aria-label={!expanded && ids.length === 2 ? '调整组合' : undefined}
              onClick={() => setExpanded(!expanded)}>
              {expanded ? '收起' : ids.length === 2 ? <span>调整<span className={s.qualifier}>组合</span></span> : <><Plus size={14} aria-hidden />组合话题</>}
            </button>
            <div id={combineId} className={s.combine} role="group" aria-label="组合话题" data-open={expanded || undefined}>
              {ids.length === 1 ? (showMethods ? approaches : technical).map(id =>
                <button type="button" key={id} onClick={() => choose({ kind: 'topic', ids: [...ids, id] }, true)}
                  aria-label={'同时看' + label + '和' + topicName(id)}>
                  <Plus size={14} aria-hidden />{topicName(id)}
                </button>) : ids.map(id =>
                <button type="button" key={id} onClick={() => choose(topic(id), true)}>只看{topicName(id)}</button>)}
              {technical.length > 0 && approaches.length > 0 && <button type="button" className={s.switchKind}
                onClick={() => setMethods(!showMethods)}>{showMethods ? '按话题' : '按方法'}</button>}
            </div>
          </>}
      </div>
      <span className="sr-only" role="status">{locked && !drag && '已固定 ' + label + '，' + hits.map(hit => hit.label).join('、')}</span>
      <div ref={results} className={'page-list ' + s.results}>
        <ArticleRows variant="topic" label={near ? '当前文章与相关推荐' : label + '相关文章'} rows={hits} returnSearch={'?' + search} />
      </div>
      <div className={s.extra}>
        {project && <Link className={s.project} to={projectPath(project.id)}>
          <Box size={18} aria-hidden /><span>相关作品</span><strong>{project.title}</strong><span aria-hidden>→</span>
        </Link>}
        <Explanation selection={selection} hits={hits} />
      </div>
    </div>
  </section>
}
