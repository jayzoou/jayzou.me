import { useEffect, useState, type RefObject } from 'react'

export function useScrollEdges(container: RefObject<HTMLElement | null>, content?: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ scrollable: false, moreBefore: false, moreAfter: false })

  useEffect(() => {
    const wrapper = container.current
    if (!wrapper) return

    const update = () => {
      const maximum = wrapper.scrollWidth - wrapper.clientWidth
      const scrollable = maximum > 1
      const moreBefore = wrapper.scrollLeft > 1
      const moreAfter = wrapper.scrollLeft < maximum - 1
      setEdges(current => current.scrollable === scrollable && current.moreBefore === moreBefore && current.moreAfter === moreAfter
        ? current : { scrollable, moreBefore, moreAfter })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(wrapper)
    if (content?.current) observer.observe(content.current)
    wrapper.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); wrapper.removeEventListener('scroll', update) }
  }, [container, content])

  return edges
}