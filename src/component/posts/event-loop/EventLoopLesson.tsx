import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import ContentReveal from '../../ContentReveal'
import { lessonMode } from './lessonMode'
import { beatIndex, readTrail, sceneContext, storyChoice, storyContext, storySteps, type StoryBeat } from './story'

const storageKey = 'jay-event-loop-story-v1'
type Mode = 'interactive' | 'read'
type ReadingPosition = { element?: HTMLElement; beat?: StoryBeat; top?: number; focus?: boolean; reveal?: boolean }

function findScene(article: HTMLElement | null, beat: StoryBeat | undefined) {
  return beat ? article?.querySelector<HTMLElement>(`[data-lesson-beat="${beat}"]`) : undefined
}

export function EventLoopLesson({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('interactive')
  const [trail, setTrail] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [revealing, setRevealing] = useState<StoryBeat>()
  const [resetVersion, setResetVersion] = useState(0)
  const article = useRef<HTMLDivElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const position = useRef<ReadingPosition>(undefined)
  const current = storySteps[trail.length]

  useLayoutEffect(() => {
    let saved: string[] = []
    try { saved = readTrail(JSON.parse(localStorage.getItem(storageKey) || 'null')) } catch { /* Reading remains available. */ }
    setTrail(saved)
    const target = document.getElementById(window.location.hash.slice(1))
    const scene = target?.closest<HTMLElement>('[data-lesson-beat]')
    const targetIndex = storySteps.findIndex(step => step.id === scene?.dataset.lessonBeat)
    const direct = new URLSearchParams(window.location.search).get('mode') === 'read' || targetIndex > saved.length
    if (direct) setMode('read')
    if (target && article.current?.contains(target)) position.current = { element: target }
    else if (saved.length && !direct && window.scrollY === 0) {
      const resumed = findScene(article.current, storySteps[saved.length].id)
      if (resumed) position.current = { element: resumed }
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(storageKey, JSON.stringify(trail)) } catch { /* Storage may be disabled. */ }
  }, [ready, trail])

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

  function switchMode(next: Mode) {
    if (next === mode) return
    const toolbarEnd = toolbar.current?.getBoundingClientRect().bottom ?? 0
    const scenes = Array.from(article.current?.querySelectorAll<HTMLElement>('[data-lesson-beat]:not([hidden])') ?? [])
    const visible = scenes.find(element => {
      const bounds = element.getBoundingClientRect()
      return bounds.bottom > toolbarEnd && bounds.top < window.innerHeight
    })
    const index = storySteps.findIndex(step => step.id === visible?.dataset.lessonBeat)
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
      if (storySteps.findIndex(step => step.id === hashed?.dataset.lessonBeat) > trail.length) url.hash = ''
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    setRevealing(undefined)
    setMode(next)
  }

  function advance(beat: StoryBeat, action: string) {
    if (mode !== 'interactive' || beat !== current.id || !current.actions.some(option => option === action)) return
    const next = storySteps[trail.length + 1]?.id
    position.current = { beat: next, focus: true, reveal: true }
    setRevealing(next)
    setTrail(previous => previous.length === trail.length ? [...previous, action] : previous)
  }

  function restart() {
    position.current = { beat: 'opening', focus: true }
    const url = new URL(window.location.href)
    url.hash = ''
    url.searchParams.delete('mode')
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    setRevealing(undefined)
    setResetVersion(value => value + 1)
    setTrail([])
    setMode('interactive')
  }

  return <lessonMode.Provider value={mode}>
    <storyContext.Provider value={{ trail, revealing, advance }}>
      <div ref={article} className="event-loop-lesson" data-lesson-mode={mode} data-story-complete={current.id === 'complete' || undefined}>
        <div ref={toolbar} className="lesson-mode" role="group" aria-label="阅读模式">
          <button type="button" aria-pressed={mode === 'interactive'} onClick={() => switchMode('interactive')}>交互阅读</button>
          <button type="button" aria-pressed={mode === 'read'} onClick={() => switchMode('read')}>直接阅读</button>
          {trail.length > 0 && <button type="button" className="lesson-restart" onClick={restart}>从头来过</button>}
        </div>
        <div key={resetVersion} className="lesson-scenes">{children}</div>
      </div>
    </storyContext.Provider>
  </lessonMode.Provider>
}

export function LessonScene({ beat, label, storyOnly = false, children }: {
  beat: StoryBeat; label: string; storyOnly?: boolean; children: ReactNode
}) {
  const mode = useContext(lessonMode)
  const { trail, revealing } = useContext(storyContext)
  const index = beatIndex(beat)
  const unlocked = index <= trail.length
  const visible = mode === 'interactive' ? unlocked : !storyOnly
  return <sceneContext.Provider value={{ unlocked, visible }}>
    <ContentReveal as="section" className="lesson-scene" data-lesson-beat={beat} animation={mode === 'interactive' && revealing === beat ? 'scene' : undefined}
      hidden={!visible} aria-label={label} tabIndex={-1} {...(storyOnly && { 'data-knowledge-exclude': true })}>
      {children}
    </ContentReveal>
  </sceneContext.Provider>
}

export function LessonChoices({ beat, options }: {
  beat: StoryBeat; options: readonly { value: string; label: string }[]
}) {
  const { trail, advance } = useContext(storyContext)
  const chosen = storyChoice(trail, beat)
  return <LessonInteraction>
    <div className="lesson-choices">
      {options.map(option => <button type="button" key={option.value} aria-pressed={option.value === chosen}
        disabled={!!chosen} onClick={() => advance(beat, option.value)}>{option.label}</button>)}
    </div>
  </LessonInteraction>
}

export function LessonBranch({ beat, choice, children }: { beat: StoryBeat; choice: string; children: ReactNode }) {
  const { trail } = useContext(storyContext)
  const mode = useContext(lessonMode)
  return mode === 'interactive' && storyChoice(trail, beat) === choice
    ? <div className="lesson-branch" data-knowledge-exclude>{children}</div> : null
}

export function LessonContinue({ beat, children }: { beat: StoryBeat; children: ReactNode }) {
  const { trail, advance } = useContext(storyContext)
  return trail.length === beatIndex(beat) ? <LessonInteraction>
    <div className="lesson-choices"><button type="button" onClick={() => advance(beat, 'continue')}>{children}</button></div>
  </LessonInteraction> : null
}

export function LessonInteraction({ children }: { children: ReactNode }) {
  const mode = useContext(lessonMode)
  const { unlocked } = useContext(sceneContext)
  return unlocked ? <div className="lesson-interaction" data-knowledge-exclude hidden={mode === 'read'}>{children}</div> : null
}

export function LessonVisual({ children }: { children: ReactNode }) {
  const { visible } = useContext(sceneContext)
  return visible ? children : null
}

export function ExerciseAnswer({ children, reveal = false, summary = '查看解析' }: {
  children: ReactNode; reveal?: boolean; summary?: string
}) {
  const mode = useContext(lessonMode)
  return <details className="lesson-answer" open={mode === 'read' || reveal}>
    <summary>{summary}</summary>
    <ContentReveal animation={mode === 'interactive' && !reveal ? 'disclosure' : undefined}>{children}</ContentReveal>
  </details>
}
