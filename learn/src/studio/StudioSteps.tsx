import { publicEdition } from '../edition'
import { useRef, useState } from 'react'
// Keep the editors and sandbox mounted, including iframe state and text selection.
export function StudioSteps({ code, preview }: { code: boolean; preview: boolean }) {
  const [active, select] = useState('')
  const positions = useRef<Record<string, number>>({})
  const steps = [['任务', '.stream-goal,.plan-heading,.studio-grid aside,.original']]
  if (code) steps.push(['代码', '.stream-editor,.source-editor,.studio-work'])
  if (preview) steps.push(['预览', '.stream-tests,.stage-window,.studio-buttons'])
  else steps.push(['材料', '.plan-reading,.studio-work'])
  steps.push([publicEdition ? '复盘' : '本机', '#codex'])
  return (
    <nav className="studio-steps" aria-label="实作分区">
      {steps.map(([title, selectors]) => (
        <button
          key={title}
          aria-pressed={title === active}
          onClick={(e) => {
            const nav = e.currentTarget.closest('nav')!
            const find = (s: string) =>
              s
                .split(',')
                .map((v) => document.querySelector<HTMLElement>('.studio ' + v))
                .find(Boolean)
            const target = find(selectors)
            if (!target) return
            const y = (element: HTMLElement) => element.getBoundingClientRect().top + scrollY - nav.offsetHeight - 8
            const prev = steps.find((t) => t[0] === active)
            const previous = prev && find(prev[1])
            if (previous && active !== title)
              positions.current[active] = Math.max(0, Math.min(scrollY - y(previous), previous.offsetHeight - 90))
            window.scrollTo(
              0,
              y(target) +
                (active === title ? 0 : Math.max(0, Math.min(positions.current[title] ?? 0, target.offsetHeight - 90))),
            )
            select(title)
          }}
        >
          {title}
        </button>
      ))}
    </nav>
  )
}
