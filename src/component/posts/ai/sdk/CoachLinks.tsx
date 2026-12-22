import { useEffect, useState } from 'react'

export default function CoachLinks() {
  const [origin, setOrigin] = useState('')
  useEffect(() => {
    const configured = import.meta.env.VITE_LEARN_ORIGIN
    if (configured && /^https:\/\/[\w.-]+(:\d+)?\/?$/.test(configured)) setOrigin(new URL(configured).origin)
    else if (['localhost', '127.0.0.1'].includes(location.hostname)) setOrigin('http://127.0.0.1:5190')
  }, [])
  return origin ? <p data-knowledge-exclude="">
    <a href={origin + '/courses/interview-coach/grading/'}>拿同一份作答，逐项复核这 100 分</a>
    {' · '}<a href={origin + '/courses/reliable-chat/lost-ack/'}>检查写入后丢失的回执</a>
  </p> : null
}
