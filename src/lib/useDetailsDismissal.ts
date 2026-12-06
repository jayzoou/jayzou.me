import { useEffect, useRef, type FocusEvent, type KeyboardEvent } from 'react'

export function useDetailsDismissal() {
  const ref = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      const details = ref.current
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])

  return {
    ref,
    onKeyDown(event: KeyboardEvent<HTMLDetailsElement>) {
      if (event.key !== 'Escape' || !event.currentTarget.open) return
      event.preventDefault()
      event.currentTarget.open = false
      event.currentTarget.querySelector('summary')?.focus()
    },
    onBlur(event: FocusEvent<HTMLDetailsElement>) {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
    },
  }
}
