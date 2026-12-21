import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { askPath } from '../lib/pageRoutes'
import s from './HomeInvite.module.css'

export default function HomeInvite({ to = askPath }: { to?: string }) {
  return <p className={s.invite}>
    <span>想找文章，或是多了解我一点？</span>
    <Link to={to} aria-description={to === askPath ? '打开 AI 对话助手' : '查看问答示例'}>
      <span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.65" aria-hidden>
          <path d="M6.5 3.5H17.5Q22 3.5 22 8V14Q22 18.5 17.5 18.5H10L5.5 21.5V18.3Q2 17.8 2 14V8Q2 3.5 6.5 3.5Z" />
          <path d="M7 14.2 9.8 7.8h.5l2.8 6.4M8 12.2H12M16.1 7.8v6.4" />
        </svg>
        问阿橘
        <ArrowRight size={16} aria-hidden />
      </span>
    </Link>
  </p>
}
