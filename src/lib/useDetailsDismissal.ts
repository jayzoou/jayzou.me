import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type SyntheticEvent } from 'react'

export function useDetailsDismissal(onOpen?: (details: HTMLDetailsElement) => void) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [opened, setOpened] = useState<HTMLDetailsElement | null>(null)

  useEffect(() => {
    if (!opened) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !opened.contains(event.target)) opened.open = false
    }
    // A layout change can resize the trigger without hiding it.
    const width = opened.offsetWidth
    const observer = new ResizeObserver(() => {
      if (opened.getClientRects().length && opened.offsetWidth === width) return
      opened.open = false
      setOpened(null)
    })
    observer.observe(opened)
    document.addEventListener('pointerdown', dismiss)
    return () => {
      observer.disconnect()
      document.removeEventListener('pointerdown', dismiss)
    }
  }, [opened])

  return {
    ref,
    onToggle(event: SyntheticEvent<HTMLDetailsElement>) {
      const details = event.currentTarget
      setOpened(details.open ? details : null)
      if (details.open) onOpen?.(details)
    },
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
