import { Link } from 'react-router-dom'
import { getArticle } from '../../../content/catalog'
import { replayUrl, topic, type Replay } from './replay'
import './entry.css'

const entrances = {
  js: { label: '把一次点击完整放慢', replay: { lab: 'click', from: 1, to: 2, step: 1 } },
  vue: { label: '对比两种加三罐的写法', replay: { lab: 'batch', wait: false, step: 3 } },
  update: { label: '看看 Vue 前后还发生了什么', replay: { lab: 'click', from: 1, to: 2, step: 3 } },
  browser: { label: '从点击开始，追踪这一帧', replay: { lab: 'click', from: 1, to: 2, step: 4 } },
} satisfies Record<string, { label: string; replay: Replay }>

export function ClickEntry({ from }: { from: keyof typeof entrances }) {
  const { label, replay } = entrances[from]
  return <Link className="click-entry" to={replayUrl(replay)} state={{ clickFrom: from }} data-knowledge-exclude="">
    <span><small>跨教程 · {getArticle(topic)?.title}</small>{label}</span>
    <span aria-hidden="true">→</span>
  </Link>
}
