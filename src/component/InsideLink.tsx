import { ArrowRight } from 'lucide-react'
import { Link, type LinkProps } from 'react-router-dom'
import s from './InsideLink.module.css'

export default function InsideLink({ children, summary, ...props }: LinkProps & { summary?: boolean }) {
  return <Link {...props} className={summary ? s.summary : s.inline}>
    <span className={s.mark} aria-hidden><i/><i/><i/></span>
    <span>
      {summary && <span className="sr-only">本站幕后 · </span>}{children}
      {summary && <small>16 个示例 · 96 个技术问题</small>}
    </span>
    <ArrowRight size={16} aria-hidden/>
  </Link>
}
