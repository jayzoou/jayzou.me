import { useEffect, useRef, useState, type ComponentProps } from 'react'

const ArticleTable = (props: ComponentProps<'table'>) => {
  const container = useRef<HTMLDivElement>(null)
  const table = useRef<HTMLTableElement>(null)
  const [scrollable, setScrollable] = useState(false)
  const [moreLeft, setMoreLeft] = useState(false)
  const [moreRight, setMoreRight] = useState(false)

  useEffect(() => {
    const wrapper = container.current
    const element = table.current
    if (!wrapper || !element) return

    const update = () => {
      const maximum = wrapper.scrollWidth - wrapper.clientWidth
      setScrollable(maximum > 1)
      setMoreLeft(wrapper.scrollLeft > 1)
      setMoreRight(wrapper.scrollLeft < maximum - 1)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(wrapper)
    observer.observe(element)
    wrapper.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); wrapper.removeEventListener('scroll', update) }
  }, [])

  return <div className="article-table" data-more-left={moreLeft || undefined} data-more-right={moreRight || undefined}>
    <div className="table-scroll" ref={container} tabIndex={scrollable ? 0 : undefined}
      role={scrollable ? 'region' : undefined} aria-label={scrollable ? '可横向滚动的表格' : undefined}>
      <table {...props} ref={table} />
    </div>
    {moreRight && <span className="table-scroll-hint" aria-hidden="true">可横向滚动 →</span>}
  </div>
}

export default ArticleTable
