import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import './composer.css'

function resize(field: HTMLTextAreaElement) {
  if (!field.clientWidth) return
  field.style.height = 'auto'
  field.style.height = field.scrollHeight + 'px'
}

export function useComposer(value: string, placeholder?: string) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (textarea.current) resize(textarea.current)
  }, [value, placeholder])

  useLayoutEffect(() => {
    const field = textarea.current
    if (!field) return
    // Docking, folding and reopening the inspector can rewrap the same draft.
    // A larger base font can wrap the draft even when the input width stays fixed.
    const metrics = () => {
      const style = getComputedStyle(field)
      return [field.clientWidth, style.fontSize, style.lineHeight, style.paddingInline].join('|')
    }
    let previous = metrics()
    let frame = 0
    const schedule = () => {
      if (frame || previous === metrics()) return
      // Changing the observed field's height during delivery causes a WebKit resize loop.
      frame = requestAnimationFrame(() => {
        frame = 0
        previous = metrics()
        resize(field)
      })
    }
    const observer = new ResizeObserver(schedule)
    const rootStyle = new MutationObserver(schedule)
    rootStyle.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] })
    observer.observe(field)
    return () => {
      observer.disconnect()
      rootStyle.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing ||
      event.keyCode === 229 || matchMedia('(pointer: coarse)').matches) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }
  return { textarea, onKeyDown }
}
