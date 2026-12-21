import type { DeskCalendar } from '../lib/deskCalendar'
import { Headphones } from './DeskScenes'

function SantaHat() {
  return <g data-hat="santa" transform="translate(14 7) scale(.51) rotate(-9 32 14)">
    <path d="M15 14Q25-9 39-6Q50-4 54 9L43 4L49 15Z" fill="#dc4143" stroke="#9d3336" strokeWidth="1.1" />
    <path d="M20 12Q27-3 39-4Q29 1 28 13Z" fill="#f46451" />
    <path d="M39 2Q44 3 48 7" stroke="#ab3334" strokeWidth="1.6" />
    <path d="M16 16Q31 10 48 16" stroke="#fffae7" strokeWidth="7.4" />
    <circle cx="54" cy="10" r="5" fill="#fffae7" />
  </g>
}

function PartyHat() {
  return <g data-hat="party" transform="translate(14 6) scale(.58) rotate(8 32 12)">
    <path d="M20 14L31-8 44 14Q32 18 20 14" fill="#f37a90" stroke="#a64560" />
    <path d="M23 9l13-8 2 4-17 9ZM29 15l11-7 2 4-7 4Z" fill="#ffdc94" />
    <path d="M20 14Q32 18 44 14" stroke="#fff2bf" strokeWidth="3" />
    <circle cx="31" cy="-8" r="3.7" fill="#ffda70" />
  </g>
}

// Keep ears and whiskers clear. The music notes also work without headphones.
export default function CatOutfit({ calendar, listening }: { calendar?: DeskCalendar; listening?: boolean }) {
  if (calendar?.special === 'christmas') return <SantaHat />
  if (calendar?.special === 'birthday') return <PartyHat />
  return listening ? <Headphones /> : null
}
