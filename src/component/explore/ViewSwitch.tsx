import styles from './Explore.module.css'

export default function ViewSwitch<T extends string>({ label, options, value, select }: {
  label: string; options: readonly T[]; value: T; select: (option: T) => void
}) {
  return <div className={styles.tabs} role="group" aria-label={label}>
    {options.map((item, index) => <button key={item} type="button" aria-pressed={item === value}
      onClick={() => select(item)} onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        const last = options.length - 1
        const next = event.key === 'ArrowLeft' ? (index || options.length) - 1 :
          event.key === 'ArrowRight' ? (index + 1) % options.length :
            event.key === 'Home' ? 0 : event.key === 'End' ? last : undefined
        if (next === undefined) return
        event.preventDefault()
        event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus({ preventScroll: true })
        select(options[next])
      }}>{item}</button>)}
  </div>
}
