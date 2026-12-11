import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import ContentReveal from '../../../ContentReveal'
import { theaterMode, type TheaterMode } from './theaterMode'

export interface TheaterStep {
  id: string
  actions: readonly string[]
}

export interface Episode {
  storageKey: string
  steps: readonly TheaterStep[]
}

type ReadingPosition = { element?: HTMLElement; beat?: string; top?: number; focus?: boolean; reveal?: boolean }

const theaterContext = createContext<{
  steps: readonly TheaterStep[]
  trail: readonly string[]
  revealing?: string
  advance: (beat: string, action: string) => void
}>({ steps: [], trail: [], advance: () => {} })
const sceneContext = createContext({ unlocked: true, visible: true })

function beatIndex(steps: readonly TheaterStep[], beat: string) {
  const index = steps.findIndex(step => step.id === beat)
  if (index < 0) throw new Error(`Unknown theater beat: ${beat}`)
  return index
}

function readTrail(steps: readonly TheaterStep[], value: unknown) {
  const trail: string[] = []
  if (!Array.isArray(value)) return trail
  for (const [index, step] of steps.entries()) {
    const action: unknown = value[index]
    if (typeof action !== 'string' || !step.actions.some(option => option === action)) break
    trail.push(action)
  }
  return trail
}

function findScene(article: HTMLElement | null, beat: string | undefined) {
  return beat ? article?.querySelector<HTMLElement>(`[data-lesson-beat="${beat}"]`) : undefined
}

export function Theater({ episode, children }: { episode: Episode; children: ReactNode }) {
  const { steps, storageKey } = episode
  const [mode, setMode] = useState<TheaterMode>('interactive')
  const [trail, setTrail] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [revealing, setRevealing] = useState<string>()
  const [resetVersion, setResetVersion] = useState(0)
  const article = useRef<HTMLDivElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const position = useRef<ReadingPosition>(undefined)
  const current = steps[trail.length]

  useLayoutEffect(() => {
    let saved: string[] = []
    try { saved = readTrail(steps, JSON.parse(localStorage.getItem(storageKey) || 'null')) } catch { /* Reading remains available. */ }
    setTrail(saved)
    const target = document.getElementById(window.location.hash.slice(1))
    const scene = target?.closest<HTMLElement>('[data-lesson-beat]')
    const targetIndex = steps.findIndex(step => step.id === scene?.dataset.lessonBeat)
    const direct = new URLSearchParams(window.location.search).get('mode') === 'read' || targetIndex > saved.length
    if (direct) setMode('read')
    if (target && article.current?.contains(target)) position.current = { element: target }
    else if (saved.length && !direct && window.scrollY === 0) {
      const resumed = findScene(article.current, steps[saved.length].id)
      if (resumed) position.current = { element: resumed }
    }
    setReady(true)
  }, [steps, storageKey])

  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(storageKey, JSON.stringify(trail)) } catch { /* Storage may be disabled. */ }
  }, [ready, storageKey, trail])

  useEffect(() => {
    const openAnchor = () => {
      const element = document.getElementById(window.location.hash.slice(1))
      if (!element || !article.current?.contains(element) || !element.closest('[hidden]')) return
      position.current = { element }
      setRevealing(undefined)
      setMode('read')
    }
    window.addEventListener('hashchange', openAnchor)
    return () => window.removeEventListener('hashchange', openAnchor)
  }, [])

  useLayoutEffect(() => {
    const destination = position.current
    if (!destination || !ready) return
    position.current = undefined
    const { top, focus, reveal } = destination
    const element = destination.element ?? findScene(article.current, destination.beat)
    if (!element) return
    if (reveal) {
      const start = element.getBoundingClientRect().top
      const toolbarEnd = toolbar.current?.getBoundingClientRect().bottom ?? 0
      // Leave the preceding question in place when there is room for the answer.
      if (start < toolbarEnd || start > window.innerHeight - 120) {
        const readingLine = start < toolbarEnd ? toolbarEnd + 16 : Math.max(toolbarEnd + 16, window.innerHeight / 3)
        window.scrollTo({
          top: window.scrollY + start - readingLine,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        })
      }
    } else if (top !== undefined) window.scrollBy(0, element.getBoundingClientRect().top - top)
    else element.scrollIntoView({ block: 'start' })
    if (focus) element.focus({ preventScroll: true })
  }, [mode, ready, trail])

  function switchMode(next: TheaterMode) {
    if (next === mode) return
    const toolbarEnd = toolbar.current?.getBoundingClientRect().bottom ?? 0
    const scenes = Array.from(article.current?.querySelectorAll<HTMLElement>('[data-lesson-beat]:not([hidden])') ?? [])
    const visible = scenes.find(element => {
      const bounds = element.getBoundingClientRect()
      return bounds.bottom > toolbarEnd && bounds.top < window.innerHeight
    })
    const index = steps.findIndex(step => step.id === visible?.dataset.lessonBeat)
    const element = visible && (next === 'read' || index <= trail.length)
      ? visible : findScene(article.current, current.id)
    if (element) position.current = {
      element,
      top: element === visible ? Math.max(toolbarEnd + 8, visible.getBoundingClientRect().top) : undefined,
    }
    const url = new URL(window.location.href)
    if (next === 'read') url.searchParams.set('mode', 'read')
    else {
      url.searchParams.delete('mode')
      const hashed = document.getElementById(url.hash.slice(1))?.closest<HTMLElement>('[data-lesson-beat]')
      if (steps.findIndex(step => step.id === hashed?.dataset.lessonBeat) > trail.length) url.hash = ''
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    setRevealing(undefined)
    setMode(next)
  }

  function advance(beat: string, action: string) {
    if (mode !== 'interactive' || beat !== current.id || !current.actions.some(option => option === action)) return
    const next = steps[trail.length + 1]?.id
    position.current = { beat: next, focus: true, reveal: true }
    setRevealing(next)
    setTrail(previous => previous.length === trail.length ? [...previous, action] : previous)
  }

  function restart() {
    position.current = { beat: steps[0].id, focus: true }
    const url = new URL(window.location.href)
    url.hash = ''
    url.searchParams.delete('mode')
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    setRevealing(undefined)
    setResetVersion(value => value + 1)
    setTrail([])
    setMode('interactive')
  }

  return <theaterMode.Provider value={mode}>
    <theaterContext.Provider value={{ steps, trail, revealing, advance }}>
      <div ref={article} className="grammar-theater" data-lesson-mode={mode} data-story-complete={current.id === steps[steps.length - 1].id || undefined}>
        <div ref={toolbar} className="lesson-mode" role="group" aria-label="阅读模式">
          <button type="button" aria-pressed={mode === 'interactive'} onClick={() => switchMode('interactive')}>交互阅读</button>
          <button type="button" aria-pressed={mode === 'read'} onClick={() => switchMode('read')}>直接阅读</button>
          {trail.length > 0 && <button type="button" className="lesson-restart" onClick={restart}>从头来过</button>}
        </div>
        <div key={resetVersion} className="lesson-scenes">{children}</div>
      </div>
    </theaterContext.Provider>
  </theaterMode.Provider>
}

export function Scene({ beat, label, storyOnly = false, children }: {
  beat: string; label: string; storyOnly?: boolean; children: ReactNode
}) {
  const mode = useContext(theaterMode)
  const { steps, trail, revealing } = useContext(theaterContext)
  const index = beatIndex(steps, beat)
  const unlocked = index <= trail.length
  const visible = mode === 'interactive' ? unlocked : !storyOnly
  return <sceneContext.Provider value={{ unlocked, visible }}>
    <ContentReveal as="section" className="lesson-scene" data-lesson-beat={beat} animation={mode === 'interactive' && revealing === beat ? 'scene' : undefined}
      hidden={!visible} aria-label={label} tabIndex={-1} {...(storyOnly && { 'data-knowledge-exclude': true })}>
      {children}
    </ContentReveal>
  </sceneContext.Provider>
}

export function Choices({ beat, options }: {
  beat: string; options: readonly { value: string; label: string }[]
}) {
  const { steps, trail, advance } = useContext(theaterContext)
  const chosen = trail[beatIndex(steps, beat)]
  return <Interaction>
    <div className="lesson-choices">
      {options.map(option => <button type="button" key={option.value} aria-pressed={option.value === chosen}
        disabled={!!chosen} onClick={() => advance(beat, option.value)}>{option.label}</button>)}
    </div>
  </Interaction>
}

export function Branch({ beat, choice, includeInRead = false, children }: {
  beat: string; choice: string; includeInRead?: boolean; children: ReactNode
}) {
  const { steps, trail } = useContext(theaterContext)
  const mode = useContext(theaterMode)
  const selected = trail[beatIndex(steps, beat)] === choice
  if (includeInRead) return <div className="lesson-branch" hidden={mode === 'interactive' && !selected}>{children}</div>
  return mode === 'interactive' && selected
    ? <div className="lesson-branch" data-knowledge-exclude>{children}</div> : null
}

type QuestionOption = { value: string; label: string; hint?: string }
type QuestionPrompt =
  | { options: readonly QuestionOption[]; parts?: never }
  | { parts: readonly (string | QuestionOption)[]; options?: never }

export function SceneQuestion({ beat, options, parts }: { beat: string } & QuestionPrompt) {
  const mode = useContext(theaterMode)
  const { steps, trail, advance } = useContext(theaterContext)
  const [feedback, setFeedback] = useState<string>()
  const active = mode === 'interactive' && beatIndex(steps, beat) === trail.length

  function select(option: QuestionOption) {
    if (option.hint) setFeedback(option.value)
    else advance(beat, option.value)
  }

  const selected = (options ?? parts).find((part): part is QuestionOption => typeof part !== 'string' && part.value === feedback)
  const renderOption = (option: QuestionOption) =>
    <button type="button" key={option.value} onClick={() => select(option)}>{option.label}</button>

  return <>
    {parts && <p className="lesson-sentence-parts" lang="en">
      {parts.map(part => typeof part === 'string' ? part
        : active ? renderOption(part) : <span key={part.value}>{part.label}</span>)}
    </p>}
    {active && <Interaction>
      {options && <div className="lesson-choices">{options.map(renderOption)}</div>}
      <div role="status">
        {selected?.hint && <ContentReveal key={feedback} animation="inline">
          <p className="bench-feedback" data-tone="error">{selected.hint}</p>
        </ContentReveal>}
      </div>
      <div className="lesson-controls">
        <button type="button" onClick={() => advance(beat, 'show')}>查看推导</button>
      </div>
    </Interaction>}
  </>
}

export function Continue({ beat, children }: { beat: string; children: ReactNode }) {
  const { steps, trail, advance } = useContext(theaterContext)
  return trail.length === beatIndex(steps, beat) ? <Interaction>
    <div className="lesson-choices"><button type="button" onClick={() => advance(beat, 'continue')}>{children}</button></div>
  </Interaction> : null
}

export function Interaction({ children }: { children: ReactNode }) {
  const mode = useContext(theaterMode)
  const { unlocked } = useContext(sceneContext)
  return unlocked ? <div className="lesson-interaction" data-knowledge-exclude hidden={mode === 'read'}>{children}</div> : null
}

export function Visual({ children }: { children: ReactNode }) {
  const { visible } = useContext(sceneContext)
  return visible ? children : null
}

export function Answer({ children, reveal = false, summary = '查看解析' }: {
  children: ReactNode; reveal?: boolean; summary?: string
}) {
  const mode = useContext(theaterMode)
  return <details className="lesson-answer" open={mode === 'read' || reveal}>
    <summary>{summary}</summary>
    <ContentReveal animation={mode === 'interactive' && !reveal ? 'disclosure' : undefined}>{children}</ContentReveal>
  </details>
}
