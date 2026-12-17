import { useState, type ReactNode } from 'react'
import { Columns2 } from 'lucide-react'
import styles from './Panorama.module.css'

export default function CodeCompare({ children, reference, label = '对照手写实现' }: { label?: string; children: ReactNode; reference?: ReactNode }) {
  const [show, setShow] = useState(false)
  if (!reference) return children
  return <>
    <button className={styles.link} aria-expanded={show} onClick={() => setShow(!show)}>
      <Columns2 size={15}/>{show ? '收起对照' : label}
    </button>
    <div className={show ? styles.compare : undefined}>{children}{show && reference}</div>
  </>
}
