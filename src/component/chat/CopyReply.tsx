import { Check, Copy } from 'lucide-react'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'

const CopyReply = ({ text }: { text: string }) => {
  const { state, copy } = useClipboardFeedback()
  const label = state === 'failed' ? '复制失败，请选择文本' : state === 'copied' ? '已复制' : '复制回复'
  return <><button className="copy-reply" type="button" data-copy-state={state}
    aria-label={label} title={label} onClick={() => { void copy(text) }}>
      {state === 'failed' ? '复制失败，请选择文本' : state === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
    </button>
    <span role="status" className="sr-only">{state !== 'idle' && label}</span></>
}
export default CopyReply
