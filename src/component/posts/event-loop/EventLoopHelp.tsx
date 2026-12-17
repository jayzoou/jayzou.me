import { lazy, Suspense, useContext, useState } from 'react'
import { lessonMode } from './lessonMode'
import { eventLoopExercises, type EventLoopExercise } from '../../../../shared/ai/eventLoopLesson'
import ContentReveal from '../../ContentReveal'

const HelpForm = lazy(() => import('./EventLoopHelpForm'))

export default function EventLoopHelp({ exercise, prediction }: { exercise: EventLoopExercise; prediction?: string }) {
  const mode = useContext(lessonMode)
  const [open, setOpen] = useState(false)
  return <details className="lesson-help" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>AI 点拨</summary>
    {open && <ContentReveal animation="disclosure">
      <Suspense fallback={<p role="status">正在载入点拨工具…</p>}>
        <HelpForm mode={mode} question={eventLoopExercises[exercise]} exercise={exercise} prediction={prediction} />
      </Suspense>
    </ContentReveal>}
  </details>
}
