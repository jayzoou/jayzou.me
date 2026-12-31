import type { ArticleSelection, Source } from '../../../shared/ai/contracts'

export type PageScope = { path: string; version: string; anchors: string[] }
export type Focus = { node: HTMLElement; selection?: ArticleSelection; notice?: string }
export const askEvent = 'aju:ask-in-article'
export function askInArticle(node: HTMLElement | null, initiator: HTMLElement, question?: string) {
  node?.dispatchEvent(new CustomEvent(askEvent, { bubbles: true, detail: { initiator, question } }))
}
export const blockText = (node: HTMLElement) => node.textContent?.replace(/\n$/, '') ?? ''

export function chapter(node: HTMLElement, scope: PageScope) {
  const headings = node.closest('main')?.querySelectorAll<HTMLElement>('h1[id],h2[id],h3[id],span[id]') ?? []
  return Array.from(headings).reverse().find(h => scope.anchors.includes(h.id)
    && (h === node || (h.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)))
}

export function pick(node: HTMLElement, scope: PageScope, start?: number, end?: number): Focus {
  const anchor = chapter(node, scope)?.id
  if (!anchor || node.closest('[data-knowledge-exclude]') && !node.dataset.readingActivity) {
    return { node, notice: '这部分没有可核对的原文，请改问整节。' }
  }
  const location = { path: scope.path, version: scope.version, anchor }
  const id = node.dataset.readingActivity
  if (id === 'likes' || id === 'loop') return { node, selection: { ...location, kind: 'activity', id } }
  const block = node.dataset.aju
  if (!block) return { node, selection: { ...location, kind: 'section' } }
  if (document.querySelectorAll('main [data-aju="' + CSS.escape(block) + '"]').length !== 1) {
    return { node, notice: '无法确定是哪一处原文，请改问整节。' }
  }
  const text = blockText(node)
  if (block.startsWith('c')) {
    const lines = text.split('\n')
    const from = start ?? 1
    const to = end ?? Math.min(20, lines.length)
    const selection = { ...location, kind: 'code' as const, block, start: from, end: to }
    const value = lines.slice(from - 1, to).join('\n')
    const notice = to - from >= 20 || value.length > 800 || !value.trim() ? '请选择有内容的代码，最多 20 行、800 字。' : undefined
    return { node, selection, notice }
  }
  const selection = { ...location, kind: 'paragraph' as const, block, start: start ?? 0, end: end ?? text.length }
  return { node, selection, notice: selection.end - selection.start > 800 ? '请缩小选区，最多选择 800 字。' : undefined }
}

function element(node: Node) {
  return (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('main [data-aju]')
}

export function selectedText(scope: PageScope) {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || !selection.rangeCount) return
  const range = selection.getRangeAt(0)
  const node = element(range.startContainer)
  if (!node || node.closest('[data-knowledge-exclude]')) return
  const rect = range.getBoundingClientRect()
  if (selection.rangeCount !== 1 || element(range.endContainer) !== node) {
    return { rect, focus: { node, notice: '选区跨越了多个段落，请缩小到一段或改问整节。' } }
  }
  const before = document.createRange()
  before.selectNodeContents(node)
  before.setEnd(range.startContainer, range.startOffset)
  const start = before.toString().length
  const end = start + range.toString().length
  if (!range.toString().trim()) return
  if (node.tagName === 'PRE') {
    const line = (i: number) => blockText(node).slice(0, i).split('\n').length
    return { rect, focus: pick(node, scope, line(start), line(end - 1)) }
  }
  return { rect, focus: pick(node, scope, start, end) }
}

export function preview({ node, selection }: Focus) {
  if (!selection) return ''
  const text = blockText(node)
  if (selection.kind === 'code') return text.split('\n').slice(selection.start - 1, selection.end).join('\n')
  if (selection.kind === 'paragraph') return text.slice(selection.start, selection.end)
  return selection.kind === 'section' ? text : node.getAttribute('aria-label') ?? '当前实验'
}

export function locate(source: Source, scope: PageScope): Focus | undefined {
  if (source.path !== scope.path || source.version !== scope.version || !scope.anchors.includes(source.anchor)) return
  const pos = source.position
  const node = pos ? document.querySelector<HTMLElement>('main [data-aju="' + CSS.escape(pos.block) + '"]')
    : document.getElementById(source.anchor)
  if (!node || !node.closest('main')) return
  if (pos?.through) {
    const quote = node.closest('blockquote')
    const parts = Array.from(quote?.querySelectorAll<HTMLElement>('p[data-aju]') ?? [])
    if (!quote || parts[0] !== node || parts.at(-1)?.dataset.aju !== pos.through
      || chapter(node, scope)?.id !== source.anchor || parts.map(blockText).join('\n') !== source.excerpt) return
    return { node: quote }
  }
  const focus = pick(node, scope, pos?.start, pos?.end)
  if (focus.selection?.anchor !== source.anchor || (pos && preview(focus) !== source.excerpt)) return
  return focus
}

// Highlight a Range without replacing any React or Shiki nodes.
export function mark(focus: Focus) {
  const { node, selection } = focus
  if (!('highlights' in CSS) || typeof Highlight === 'undefined') return
  if (!selection) {
    if (node.tagName !== 'BLOCKQUOTE') return
    const quote = document.createRange()
    quote.selectNodeContents(node)
    CSS.highlights.set('aju-source', new Highlight(quote))
    return () => { CSS.highlights.delete('aju-source') }
  }
  const text = blockText(node)
  const start = selection.kind === 'paragraph' ? selection.start
    : selection.kind === 'code' && selection.start > 1 ? text.split('\n').slice(0, selection.start - 1).join('\n').length + 1 : 0
  const end = start + preview(focus).length
  const range = document.createRange()
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  let offset = 0
  while (walker.nextNode()) {
    const next = offset + (walker.currentNode.textContent?.length ?? 0)
    if (start >= offset && start < next) range.setStart(walker.currentNode, start - offset)
    if (end > offset && end <= next) {
      range.setEnd(walker.currentNode, end - offset)
      CSS.highlights.set('aju-source', new Highlight(range))
      return () => { CSS.highlights.delete('aju-source') }
    }
    offset = next
  }
}
