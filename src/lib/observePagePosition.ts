interface PagePosition {
  scrollable: number
  top: number
  height: number
  atEnd: boolean
}

// Keep a single scheduled read per frame, including layout changes without scrolling.
export function observePagePosition(
  root: HTMLElement,
  toolbar: HTMLElement | null,
  measure: () => void,
  update: (position: PagePosition) => void,
) {
  let frame = 0
  const schedule = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const top = window.scrollY
      const height = window.innerHeight
      const scrollable = document.documentElement.scrollHeight - height
      update({ top, height, scrollable, atEnd: scrollable > 0 && top >= scrollable - 1 })
    })
  }
  const resize = () => {
    measure()
    schedule()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  if (toolbar) observer.observe(toolbar)
  resize()
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', resize)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', resize)
  }
}

// Headings follow document order. Read live positions so expanding a lesson
// or moving an anchor never depends on offsets cached before the change.
export function currentSection(elements: HTMLElement[], line: number, atEnd: boolean) {
  if (atEnd) return elements.at(-1)
  let start = 0
  let end = elements.length
  while (start < end) {
    const middle = Math.floor((start + end) / 2)
    if (elements[middle].getBoundingClientRect().top <= line) start = middle + 1
    else end = middle
  }
  return elements[start - 1]
}
