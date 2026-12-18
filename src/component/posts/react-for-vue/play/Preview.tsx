import { useEffect, useRef, type SyntheticEvent } from 'react'
import runtime from 'virtual:react-preview'
import styles from './frame.css?raw'

// Only the trusted bootstrap goes into srcdoc. A new frame owns every successful build.
const documentText = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<style>${styles}</style></head>
<body><div id="root"></div><script>${runtime.replace(/<\/script/gi, '<\\/script')}</script></body></html>`

type Props = { id: number; js: string; receive: (id: number, value: unknown) => void; close: () => void }

export function Preview({ id, js, receive, close }: Props) {
  const port = useRef<MessagePort | null>(null)
  const paint = useRef(0)
  useEffect(() => () => {
    port.current?.close()
    cancelAnimationFrame(paint.current)
  }, [])

  function start(event: SyntheticEvent<HTMLIFrameElement>) {
    if (port.current) {
      receive(id, { type: 'error', text: '预览不支持页面跳转，请重新运行。' })
      return
    }
    const channel = new MessageChannel()
    port.current = channel.port1
    port.current.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (!data || typeof data !== 'object' || !('type' in data)) return
      if (data.type === 'escape') close()
      else if (data.type === 'ready') {
        paint.current = requestAnimationFrame(() => receive(id, data))
      } else receive(id, data)
    }
    event.currentTarget.contentWindow?.postMessage(js, '*', [channel.port2])
  }

  return <iframe sandbox="allow-scripts" title="React 实时预览" referrerPolicy="no-referrer"
    srcDoc={documentText} onLoad={start}/>
}
