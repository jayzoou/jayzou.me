import { Search, X } from 'lucide-react'
import { useRef } from 'react'
import './SearchField.css'

interface Props {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}

export default function SearchField({ label, placeholder, value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return <div className="search-field">
    <Search size={16} aria-hidden />
    <input ref={input} type="search" aria-label={label} placeholder={placeholder}
      value={value} onChange={event => onChange(event.currentTarget.value)} />
    {value && <button type="button" aria-label="清除筛选" onClick={() => {
      onChange('')
      input.current?.focus({ preventScroll: true })
    }}><X size={16} aria-hidden /></button>}
  </div>
}
