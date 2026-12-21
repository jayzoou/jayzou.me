import type { Growth, Season } from '../lib/deskNature'
import s from './DeskRoom.module.css'

const blossom = { spring: '#ff9ab1', summer: '#ffdf70', autumn: '#ff935e', winter: '#d2c3ff' }

function Flower({ open, color }: { open: boolean; color: string }) {
  if (!open) return <g>
    <path d="M0 3Q-5 0-1-4Q4-2 0 3" fill={color} />
    <path d="M0 4Q-3 4-3 0L0 2L3-1Q3 4 0 4" fill="#89be6b" />
  </g>
  return <g>
    <path d="M-2-2C-3-6 3-6 2-2C6-4 7 2 3 2C5 6-1 7-1 3C-4 6-7 1-3 0C-7-2-4-5-2-2" fill={color} />
    <circle r="1.75" fill="#fff1a3" />
  </g>
}

export default function HangingPlant({ growth, season }: { growth: Growth; season?: Season }) {
  const trailing = growth !== 'sprout' && growth !== 'leaves'
  const flowering = growth === 'bud' || growth === 'bloom'
  const flower = <Flower open={growth === 'bloom'} color={blossom[season ?? 'spring']} />
  return <g data-plant={growth} transform="translate(-5 2)" strokeLinecap="round">
    <path d="M0-22V-17L-8 1H8L0-17" stroke="#d3ac79" strokeWidth="1.1" />
    <circle cy="-17" r="1.5" fill="#f3be80" />
    <path d="M-8 1Q-7 13 0 13T8 1" fill="#c46c4a" />
    <path d="M-5 6Q0 10 5 6" stroke="#ffb479" strokeWidth="1.25" />
    <rect x="-9.5" y="-.5" width="19" height="4" rx="1.9" fill="#f59f67" />
    <path d="M-7 0H7" stroke="#734339" strokeWidth="2" />
    <path d="M0 0Q-2-6 2-10Q6-6 0 0M0-2Q-7-10-9-5Q-8-1 0-2" fill="#acce75" />
    {growth !== 'sprout' && <g data-leaves="">
      <path d="M1 1Q5-9 12-5Q10 1 1 1M-1 0Q-5-5-12-1Q-10 5-1 0" fill="#77b775" />
      <path d="M-1 0Q0 7-6 6Q-8 0-1 0M0 0Q7-2 7 5Q2 6 0 0" fill="#84ca86" />
    </g>}
    {trailing && <g className={s.vine} data-vines="">
      <path d="M5 1Q13 2 10 12T12 23M-6 1Q-12 3-9 13T-8 26" stroke="#679a6c" strokeWidth="1.5" />
      <path d="M10 5Q18 3 17 11Q11 11 10 5M10 12Q3 10 3 18Q9 18 10 12M10 19Q17 17 17 25Q10 25 10 19M-10 8Q-3 8-3 15Q-9 15-10 8M-8 18Q-14 17-12 25Q-7 24-8 18M-8 22Q0 21-1 28Q-8 29-8 22" fill="#61ad7f" />
      {flowering && <g transform="translate(-7 18) rotate(-25)">{flower}</g>}
    </g>}
    {flowering && <g data-flowers={growth}>
      <g transform="translate(6 -6)">{flower}</g>
      <g transform="translate(-5 -5) scale(.8) rotate(-18)">{flower}</g>
    </g>}
  </g>
}
