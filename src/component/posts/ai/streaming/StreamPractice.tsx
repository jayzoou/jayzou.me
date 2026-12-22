import { useEffect, useState } from 'react'

export default function StreamPractice({ markdown = false }: { markdown?: boolean }) {
  const [origin, setOrigin] = useState('')
  useEffect(() => {
    const configured = import.meta.env.VITE_LEARN_ORIGIN
    if (configured && /^https:\/\/[\w.-]+(:\d+)?\/?$/.test(configured)) setOrigin(new URL(configured).origin)
    else if (['localhost', '127.0.0.1'].includes(location.hostname)) setOrigin('http://127.0.0.1:5190')
  }, [])
  if (!origin) return null
  return <p data-knowledge-exclude="">去学习站试试 {markdown
    ? <a href={origin + '/courses/streaming-markdown/split/'}>挪动切点，比较两种解析结果</a>
    : <a href={origin + '/courses/reliable-chat/stream/#preview'}>中途断开，再检查下一次追问带了什么</a>}</p>
}
