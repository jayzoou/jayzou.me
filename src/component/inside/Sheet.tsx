import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import s from './Sheet.module.css'

export default function Sheet({ title, close, children }: {
  title: string; close: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const modal = ref.current!
    const trigger = document.activeElement
    modal.showModal()
    return () => {
      modal.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={ref} className={s.sheet} aria-label={title}
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div>
      <header><h2>{title}</h2><button className={s.tool} type="button" aria-label="关闭" onClick={close}><X size={19}/></button></header>
      {children}
    </div>
  </dialog>
}
