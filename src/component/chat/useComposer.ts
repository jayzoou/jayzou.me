import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import './composer.css'

function resize(field: HTMLTextAreaElement) {
  if (!field.clientWidth) return
  field.style.height = 'auto'
  field.style.height = field.scrollHeight + 'px'
}

export function useComposer(value: string) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (textarea.current) resize(textarea.current)
  }, [value])

  useLayoutEffect(() => {
    const field = textarea.current
    if (!field) return
    // Docking, folding and reopening the inspector can rewrap the same draft.
    let width = field.clientWidth
    const observer = new ResizeObserver(() => {
      if (width === field.clientWidth) return
      width = field.clientWidth
      resize(field)
    })
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing ||
      event.keyCode === 229 || matchMedia('(pointer: coarse)').matches) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }
  return { textarea, onKeyDown }
}
