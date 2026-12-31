import { useEffect, useRef, type ComponentProps } from 'react'
import { useScrollEdges } from '../lib/useScrollEdges'

const ArticleTable = (props: ComponentProps<'table'>) => {
  const container = useRef<HTMLDivElement>(null)
  const table = useRef<HTMLTableElement>(null)
  const { scrollable, moreBefore, moreAfter } = useScrollEdges(container, table)
  useEffect(() => {
    const viewport = container.current
    const first = table.current?.rows[0]?.cells[0]
    if (!scrollable || !viewport || !first || first.colSpan !== 1) return
    const observer = new ResizeObserver(() => {
      viewport.toggleAttribute('data-pin', first.offsetWidth < viewport.clientWidth * .38)
    })
    observer.observe(viewport)
    observer.observe(first)
    return () => { observer.disconnect(); viewport.removeAttribute('data-pin') }
  }, [scrollable])

  return <div className="article-table" data-more-left={moreBefore || undefined} data-more-right={moreAfter || undefined}>
    <div className="table-scroll" ref={container} tabIndex={scrollable ? 0 : undefined}
      role={scrollable ? 'region' : undefined} aria-label={scrollable ? '可横向滚动的表格' : undefined}>
      <table {...props} ref={table} />
    </div>
    {moreAfter && <span className="table-scroll-hint" aria-hidden="true">可横向滚动 →</span>}
  </div>
}

export default ArticleTable
