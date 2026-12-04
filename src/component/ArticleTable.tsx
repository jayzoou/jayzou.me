import { useEffect, useRef, useState, type ComponentProps } from 'react'

const ArticleTable = (props: ComponentProps<'table'>) => {
  const container = useRef<HTMLDivElement>(null)
  const table = useRef<HTMLTableElement>(null)
  const [scrollable, setScrollable] = useState(false)

  useEffect(() => {
    const wrapper = container.current
    const element = table.current
    if (!wrapper || !element) return

    const update = () => setScrollable(wrapper.scrollWidth > wrapper.clientWidth + 1)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(wrapper)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return <div className="article-table">
    <div className="table-scroll" ref={container} tabIndex={scrollable ? 0 : undefined}
      role={scrollable ? 'region' : undefined} aria-label={scrollable ? '可横向滚动的表格' : undefined}>
      <table {...props} ref={table} />
    </div>
    {scrollable && <span className="table-scroll-hint" aria-hidden="true">可横向滚动 →</span>}
  </div>
}

export default ArticleTable
