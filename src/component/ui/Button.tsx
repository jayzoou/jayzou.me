import type { ComponentProps } from 'react'

export default function Button({ className = '', type = 'button', ...props }: ComponentProps<'button'>) {
  return <button {...props} type={type} className={`ui-button ${className}`.trim()} />
}
