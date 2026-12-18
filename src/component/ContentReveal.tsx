import type { ComponentPropsWithoutRef } from 'react'

type ContentRevealProps = ComponentPropsWithoutRef<'div'> & {
  animation: 'disclosure' | 'inline'
}

export default function ContentReveal({ animation, children, ...props }: ContentRevealProps) {
  return <div {...props} data-content-reveal={animation}>
    <div className="content-reveal-body">{children}</div>
  </div>
}
