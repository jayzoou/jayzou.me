import { Box, Pause, Pin, Play, Plus } from 'lucide-react'
import { useContext, useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { articleTopics, type ArticleTopic } from '../../content/catalog'
import { projects } from '../../content/projectGroups'
import { projectPath } from '../../content/projects'
import {
  directions, initial, matchesTopics, points, rank, readSelection, relatedTopics, spaceParams, topicName, weight,
  type ArticlePoint, type Selection,
} from '../../lib/articleTopics'
import { ExploreActive } from '../../lib/explore/entry'
import ArticleRows from '../ArticleRows'
import SpaceSurface from './SpaceSurface'
import s from './TopicSpace.module.css'

// Browser Back can return to an unpinned preview.
const visits = new Map<string, Selection>()
const directionIds = directions.flat()
const split = Math.floor(points.length / 2)

function topic(id: ArticleTopic): Selection {
  return { kind: 'topic', ids: [id] }
}

function keyOf(selection: Selection) {
  return spaceParams('', selection).toString()
}

function labelFor(selection: Selection) {
  if (selection.kind === 'near') return selection.point.label
  return selection.ids.map(topicName).join(selection.kind === 'mix' ? ' ↔ ' : ' × ')
}

function Explanation({ selection, hits }: { selection: Selection; hits: ReturnType<typeof rank> }) {
  return <details className={s.why}>
    <summary>为什么相关？</summary>
    {selection.kind === 'near' ? <>
      <p>每篇文章的各个话题权重组成一个向量。按余弦相似度找出方向最接近的两篇，只推荐有共同话题的文章。</p>
      {hits.length === 1 && <p>目前还没有其他文章和它共享话题。</p>}
      {hits.slice(1).map(hit => <p key={hit.id}>{hit.label} · {hit.reason}，相似度 {hit.score.toFixed(2)}</p>)}
    </> : selection.kind === 'mix' ? <>
      <p>两项话题权重分别乘以各自的比重，再相加。只取正分的前三篇。同分时先看左侧权重，再按目录顺序排列。</p>
      {hits.map(hit => <p key={hit.id}>{hit.label} · {weight(hit, selection.ids[0])} × {100 - selection.percent}% + {weight(hit, selection.ids[1])} × {selection.percent}% = <b>{hit.score}</b></p>)}
    </> : <>
      <p>{selection.ids.length === 2 ? '只保留同时涉及两个话题的文章，按两项权重之和排序。' : '选中一个话题，按权重从高到低列出所有相关文章。'}同分时优先展示首页精选，再按目录顺序排列。</p>
      {hits.map(hit => <p key={hit.id}>{hit.label} · {selection.ids.map(id => topicName(id) + ' ' + weight(hit, id)).join(' + ')}</p>)}
    </>}
    <p>话题由我标注，3 是核心，2 是重点，1 是延伸。图上的位置为方便阅读而排布，实际排序取决于权重。</p>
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
  const label = labelFor(selection)
  const hits = rank(selection)
  const order = selection.kind === 'mix' || (selection.kind === 'near' && hits.length > 1)
    ? hits.map(hit => hit.label) : []
  const related = selection.kind === 'topic' && ids.length === 1 ? relatedTopics(ids[0]) : []
  const projectId = selection.kind === 'mix' ? null : articleTopics[ids.length === 1 ? ids[0] : hits[0].primary].project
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
    setPreview(next)
    setParams(spaceParams(location.search, release ? undefined : next), { replace: true, preventScrollReset: true })
    if (focus) {
      const selector = next.kind === 'near' ? '[data-id="' + next.point.id + '"]'
        : '[data-' + (directionIds.includes(next.ids[0]) ? 'topic' : 'point') + '="' + next.ids[0] + '"]'
      sky.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true })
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
    if (event.type === 'pointermove' && (fixed || expanded)) return
    if (control) {
      const point = points.find(item => item.id === control.getAttribute('data-id'))
      if (point) return { kind: 'near', point }
      const id = directionIds.find(id => id === control.getAttribute('data-topic'))
      return id && topic(id)
    }
    // Preserve the old midpoint shortcut between a specific article and its shared topic.
    const distance = (node: HTMLElement) => {
      const box = node.getBoundingClientRect()
      return Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2)
    }
    const closest = (selector: string) => Array.from(field.querySelectorAll<HTMLButtonElement>(selector),
      node => ({ node, distance: distance(node) })).sort((a, b) => a.distance - b.distance)[0]
    const a = closest('[data-point]')
    const b = closest('[data-topic]')
    if (!a || !b) return
    const point = points.find(p => p.id === a.node.dataset.id)
    const id = directionIds.find(id => id === b.node.dataset.topic)
    if (!point || !id || directionIds.includes(point.primary) || !weight(point, id)) return
    if (Math.abs(a.distance - b.distance) < 16 && a.distance < rect.height * .27) {
      return { kind: 'topic', ids: [point.primary, id] }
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
    timer.current = window.setTimeout(() => setPreview(next), 145)
  }

  function focusPreview(next: Selection) {
    if (!fixed && !expanded && document.activeElement?.matches(':focus-visible')) {
      cancel()
      setPreview(next)
    }
  }

  function leave() {
    pointer.current = null
    cancel()
  }

  function articleButton(point: ArticlePoint) {
    const next: Selection = { kind: 'near', point }
    const active = near === point
    return <button type="button" key={point.id} className={s.point} data-id={point.id} data-point={point.primary}
      data-lit={hits.some(hit => hit.id === point.id) || undefined} data-active={active || undefined}
      aria-label={point.label + '，' + point.article.title + '，浏览相邻文章'} aria-pressed={fixed && active}
      onFocus={() => focusPreview(next)} onClick={() => pick(next)}>
      <span>{point.label}</span><i aria-hidden />
    </button>
  }

  function directionButton(id: ArticleTopic) {
    const active = !near && ids.includes(id)
    return <button type="button" className={s.direction} data-topic={id} data-active={active || undefined}
      data-related={near && weight(near, id) > 0 || undefined}
      aria-pressed={fixed && active} aria-label={topicName(id) + '，' + matchesTopics([id]).length + ' 篇'}
      onFocus={() => focusPreview(topic(id))} onClick={() => pick(topic(id))}>
      <span>{topicName(id)}</span><i aria-hidden />
    </button>
  }

  return <section className={s.space} aria-label="话题空间" data-paused={paused || exploring || undefined}
    onKeyDown={event => {
      if (event.key !== 'Escape') return
      if (expanded) {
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
      <div className={s.north}>{points.slice(0, split).map(articleButton)}</div>
      {directions.map(([a, b], index) => {
        const moving = selection.kind === 'mix' && selection.ids[0] === a
        const value = moving ? selection.percent : ids.includes(a) === ids.includes(b) || near ? 50 : ids.includes(a) ? 0 : 100
        const mix = (percent: number): Selection => ({ kind: 'mix', ids: [a, b], percent })
        return <div key={a} className={s.axis} data-active={moving || !near && (ids.includes(a) || ids.includes(b)) || undefined}>
          {directionButton(a)}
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
          {directionButton(b)}
        </div>
      })}
      <div className={s.south}>{points.slice(split).map(articleButton)}</div>
    </div>

    <div className={s.legend}>
      {order.length ? <span className={s.order}>
        {near ? '相邻' : '排序'} <strong>{order[0]}</strong>{order.slice(1).map(name => <span key={name}>› {name}</span>)}
      </span> : <span>
        <span><i />点话题找文章</span><span><b />点文章看相邻</span>
      </span>}
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? '播放空间动画' : '暂停空间动画'}>
        {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
      </button>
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
          <span>{near ? hits.length > 1 ? '相邻 ' + (hits.length - 1) + ' 篇' : '独立话题' : (selection.kind === 'mix' ? '前 ' : '') + hits.length + ' 篇'}</span>
          <button type="button" onClick={() => pick(selection, true)} aria-pressed={fixed}
            aria-label={fixed ? '取消固定' : '固定话题'} title={fixed ? '取消固定' : '固定话题'}>
            <Pin size={16} aria-hidden fill={fixed ? 'currentColor' : 'none'} />
          </button>
        </div>
        {selection.kind === 'mix' ? <button type="button" className={s.both}
          onClick={() => choose({ kind: 'topic', ids: [...ids] }, true)}>只看交集 · {matchesTopics(ids).length}</button>
          : near ? <div className={s.combine}>
            {directionIds.filter(id => weight(near, id) > 0).map(id =>
              <button type="button" key={id} onClick={() => choose(topic(id), true)}>看{topicName(id)} →</button>)}
          </div> : (ids.length > 1 || related.length > 0) && <>
            <button type="button" ref={toggle} className={s.toggle} aria-expanded={expanded} aria-controls={combineId}
              aria-label={!expanded && ids.length === 2 ? '调整组合' : undefined}
              onClick={() => setExpanded(!expanded)}>
              {expanded ? '收起' : ids.length === 2 ? <span>调整<span className={s.qualifier}>组合</span></span> : <><Plus size={14} aria-hidden />组合话题</>}
            </button>
            <div id={combineId} className={s.combine} role="group" aria-label="组合话题" data-open={expanded || undefined}>
              {ids.length === 1 ? related.map(id =>
                <button type="button" key={id} onClick={() => choose({ kind: 'topic', ids: [...ids, id] }, true)}
                  aria-label={'同时看' + label + '和' + topicName(id)}>
                  <Plus size={14} aria-hidden />{topicName(id)}
                </button>) : ids.map(id =>
                <button type="button" key={id} onClick={() => choose(topic(id), true)}>只看{topicName(id)}</button>)}
            </div>
          </>}
      </div>
      <span className="sr-only" role="status">{locked && !drag && '已固定 ' + label + '，' + hits.map(hit => hit.label).join('、')}</span>
      <div ref={results} className={'page-list ' + s.results}>
        <ArticleRows variant="topic" label={label + '相关文章'} rows={hits} returnSearch={'?' + search} />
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
