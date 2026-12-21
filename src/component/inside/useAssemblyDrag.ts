import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Module } from './inventory'
import { dragPosition, width, type Motion, type Pickup } from './assembly'

type Gesture = Pickup & { pointerId: number; rect: DOMRect; moved: boolean }

function point(e: PointerEvent, rect: DOMRect) {
  const scale = width / rect.width
  return { x: (e.clientX - rect.left) * scale, y: (e.clientY - rect.top) * scale }
}

export function useAssemblyDrag(fit: (id: Module, on: boolean) => void) {
  const figure = useRef<HTMLDivElement>(null)
  const current = useRef<Gesture | null>(null)
  const skipClick = useRef(false)
  const [motion, move] = useState<Motion | null>(null)

  function cancel() {
    if (!current.current) return
    skipClick.current = true
    current.current = null
    move(null)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) { if (e.key === 'Escape') cancel() }
    window.addEventListener('keydown', key)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', cancel)
    }
  }, [])

  function update(e: PointerEvent) {
    const g = current.current
    if (!g || e.pointerId !== g.pointerId) return
    const cursor = point(e, g.rect)
    const distance = Math.hypot(cursor.x - g.start.x, cursor.y - g.start.y)
    if (!g.moved && distance * g.rect.width / width < 5) return
    g.moved = true
    skipClick.current = true
    return dragPosition(g, cursor)
  }

  // Keep the click guard on vacant sockets too. Pointer capture sends the
  // drag's final click to the original button, even after its part is gone.
  function handlers(id: Module, source: 'slot' | 'tray' | 'vacant', tap: () => void) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0 || current.current || !figure.current) return
        skipClick.current = false
        if (source === 'vacant') return
        const rect = figure.current.getBoundingClientRect()
        current.current = { id, pointerId: e.pointerId, fromSlot: source === 'slot', start: point(e, rect), rect, moved: false }
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove(e: PointerEvent) {
        const next = update(e)
        if (next) move(next)
      },
      onPointerUp(e: PointerEvent) {
        const g = current.current
        if (!g || g.pointerId !== e.pointerId) return
        const next = update(e)
        current.current = null
        move(null)
        if (next && next.dock !== g.fromSlot) fit(g.id, next.dock)
      },
      onPointerCancel(e: PointerEvent) {
        if (e.pointerId === current.current?.pointerId) cancel()
      },
      onLostPointerCapture(e: PointerEvent) {
        if (e.pointerId === current.current?.pointerId) cancel()
      },
      onClick(e: React.MouseEvent) {
        if (e.detail && skipClick.current) return
        tap()
      },
    }
  }
  return { figure, motion, handlers }
}
