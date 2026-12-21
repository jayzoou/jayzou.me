import type { DeskCalendar } from '../lib/deskCalendar'
import { Headphones, Scarf } from './DeskScenes'

export function Hoodie() {
  return <g data-hoodie="">
    <path d="M19 64Q16 56 21 51Q12 41 19 38L56 39Q67 40 60 51Q63 56 62 64Z" fill="#388c88" />
    <path d="M19 63Q17 53 27 49H53Q61 52 62 63Z" fill="#6fc8b4" />
    <path d="M19 57h41M19 61h41" stroke="#d5f6d9" strokeWidth="1.8" />
    <path d="M34 54l2 8m10-8-2 8" stroke="#fff7db" strokeWidth="1.5" />
    <path d="M23 56l4-1 2 7-6 1" fill="#388c88" />
    <circle cx="25" cy="59" r="1.5" fill="#ffda85" />
  </g>
}

function Cap() {
  return <g data-hat="cap" transform="rotate(-7 32 14)">
    <path d="M14 17Q13 1 30 1Q46 0 47 16Z" fill="#58bba9" stroke="#265f63" strokeWidth="1.1" />
    <path d="M30 2Q21 3 22 15H15Q15 4 30 2" fill="#398e8b" />
    <path d="M31 2Q39 4 39 15" stroke="#297775" />
    <path d="M15 16Q30 10 47 14Q59 17 55 20Q50 22 37 18Q27 15 15 19Z" fill="#317c7c" stroke="#255957" />
    <path d="M16 16Q37 10 53 17" stroke="#bff4db" strokeWidth="1.6" />
    <ellipse cx="30" cy="1" rx="3" ry="1.6" fill="#f3c672" />
    <path d="M31 4l1 2.5 3 .4-2.2 2 .6 3L31 10.4 28.6 12l.6-3L27 7l3-.5Z" fill="#ffdc83" />
  </g>
}

function SantaHat() {
  return <g data-hat="santa" transform="rotate(-9 32 14)">
    <path d="M15 14Q25-9 39-6Q50-4 54 9L43 4L49 15Z" fill="#dc4143" stroke="#9d3336" strokeWidth="1.1" />
    <path d="M20 12Q27-3 39-4Q29 1 28 13Z" fill="#f46451" />
    <path d="M39 2Q44 3 48 7" stroke="#ab3334" strokeWidth="1.6" />
    <path d="M16 16Q31 10 48 16" stroke="#fffae7" strokeWidth="7.4" />
    <circle cx="54" cy="10" r="5" fill="#fffae7" />
  </g>
}

function PartyHat() {
  return <g data-hat="party" transform="rotate(10 32 12)">
    <path d="M20 14L31-8 44 14Q32 18 20 14" fill="#f37a90" stroke="#a64560" />
    <path d="M23 9l13-8 2 4-17 9ZM29 15l11-7 2 4-7 4Z" fill="#ffdc94" />
    <path d="M20 14Q32 18 44 14" stroke="#fff2bf" strokeWidth="3" />
    <circle cx="31" cy="-8" r="3.7" fill="#ffda70" />
  </g>
}

// One neck layer and one hat, both in face coordinates, including rest poses.
export default function CatOutfit({ calendar, snow, listening }: {
  calendar?: DeskCalendar; snow: boolean; listening?: boolean
}) {
  const spring = calendar?.festivals.includes('spring')
  return <>
    {(snow || spring) && <Scarf />}
    {listening && <Headphones />}
    {calendar?.special === 'christmas' ? <SantaHat /> : calendar?.special === 'birthday' ? <PartyHat />
      : calendar?.casual && !spring ? <Cap /> : null}
  </>
}
