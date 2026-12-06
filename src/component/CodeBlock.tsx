import { Children, isValidElement } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'

function codeText(children: ReactNode): string {
  return Children.toArray(children).map(child => {
    if (typeof child === 'string' || typeof child === 'number') return String(child)
    if (isValidElement<{ children?: ReactNode }>(child)) return codeText(child.props.children)
    return ''
  }).join('')
}

const CodeBlock = ({ children, ...props }: ComponentProps<'pre'>) => {
  const { state, copy } = useClipboardFeedback()
  const label = state === 'failed' ? '复制失败，请选择代码复制' : state === 'copied' ? '✓ 已复制' : '复制代码'
  return <div className="code-block">
    <button type="button" className="code-copy" data-copy-state={state}
      onClick={() => { void copy(codeText(children).replace(/\n$/, '')) }} aria-label={label} title={label}>
      {state === 'idle' ? '复制' : state === 'copied' ? '✓ 已复制' : '复制失败'}
    </button>
    <pre {...props}>{children}</pre>
    <span className="sr-only" role="status">{state !== 'idle' && label}</span>
  </div>
}

export default CodeBlock
