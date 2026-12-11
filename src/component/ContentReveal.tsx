import type { ComponentPropsWithoutRef } from 'react'

type ContentRevealProps = ComponentPropsWithoutRef<'section'> & {
  as?: 'div' | 'section'
  animation?: 'scene' | 'disclosure' | 'inline'
}

export default function ContentReveal({ as: Element = 'div', animation, children, ...props }: ContentRevealProps) {
  return <Element {...props} data-content-reveal={animation}>
    <div className="content-reveal-body">{children}</div>
  </Element>
}
