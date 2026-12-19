import styles from './Studio.module.css'

export type Name = '阿橘' | '芝麻'

export function StudioArt() {
  return <svg width="0" height="0" className={styles.art} aria-hidden="true">
    <defs>
      <linearGradient id="studio-wall" x2=".75" y2="1">
        <stop stopColor="#d8e9d7" /><stop offset="1" stopColor="#a4c9be" />
      </linearGradient>
      <linearGradient id="studio-curtain"><stop stopColor="#789a89" /><stop offset=".45" stopColor="#a9bd99" /><stop offset="1" stopColor="#739486" /></linearGradient>
      <g id="studio-stool" stroke="#614738" strokeLinejoin="round" strokeWidth="2.6">
        <path d="M-53 8l-12 55q3 3 11 1l17-55M53 8l12 55q-3 3-11 1L37 9" fill="#bf8650" />
        <path d="M-77 0v9c1 17 152 17 154 0V0" fill="#c88955" />
        <ellipse rx="77" ry="13" fill="#ffe0a4" />
        <ellipse cy="-1" rx="53" ry="7" fill="#b27747" stroke="none" />
      </g>
      <g id="studio-cat" stroke="#382e2c" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path fill="var(--fur)" d="M22 0C63 6 74-17 68-39Q64-53 54-46C47-41 63-26 51-18Q46-14 32-16Z" />
        <path fill="var(--fur)" d="M-30-73Q-55-10-37-1Q-30 4 0 2Q34 5 39-3Q51-20 28-74Z" />
        <path fill="var(--cream)" stroke="none" d="M-27 0Q-25-45-3-53Q23-55 26 0Z" />
        <path fill="var(--fur)" d="M-28-27L-31-6Q-37-1-31 2Q-23 6-14 2L-12-23M27-27L30-6Q37-1 30 2Q22 6 14 2L12-23" />
        <path fill="currentColor" d="M-28-72Q7-55 36-72L54-46L39-49L34-37L23-55Q12-44-2-35Q-23-45-36-61Z" />
        <path fill="none" d="M-27-59L-2-42L19-56" stroke="#fff6df" strokeWidth="3.5" strokeDasharray="3 5" />
        <path fill="var(--fur)" d="M-51-104C-52-123-51-151-45-151Q-40-153-18-132Q0-137 18-132Q41-153 46-151C51-151 53-120 51-105C69-67 36-57 0-57C-38-57-67-69-51-104Z" />
        <path fill="#ef9888" stroke="none" d="M-43-116L-44-140L-28-127ZM43-116L44-140L28-127Z" />
        <path d="M-15-128l4 8M0-130v10M15-128l-4 8" stroke="var(--stripe)" strokeWidth="5" />
        <ellipse cy="-83" rx="33" ry="20" stroke="none" fill="var(--cream)" />
        <g fill="#27241f" stroke="none">
          <ellipse cx="-22" cy="-99" rx="7.8" ry="9.8" fill="#fff4d5" />
          <ellipse cx="22" cy="-99" rx="7.8" ry="9.8" fill="#fff4d5" />
          <ellipse cx="-21" cy="-99" rx="5.2" ry="8.2" /><ellipse cx="23" cy="-99" rx="5.2" ry="8.2" />
          <circle cx="-19" cy="-102" r="2" fill="#fff" /><circle cx="25" cy="-102" r="2" fill="#fff" />
        </g>
        <path fill="#e79685" d="M-4-90Q0-92 4-90L0-86Z" strokeWidth="2" />
        <path d="M0-86v3q-5 7-10 1m10-1q5 7 10 1M-38-86l-25-4m25 10-25 3M38-86l25-4M38-80l25 3" fill="none" strokeWidth="2.1" />
      </g>
      <g id="studio-orange" className={styles.orange}><use href="#studio-cat" /></g>
      <g id="studio-black" className={styles.black}><use href="#studio-cat" /></g>
    </defs>
  </svg>
}

function Model({ name, blue, x, y }: { name: Name; blue?: boolean; x?: number; y?: number }) {
  return <use href={name === '阿橘' ? '#studio-orange' : '#studio-black'} x={x} y={y} color={blue ? '#337db5' : name === '芝麻' ? '#f4c344' : '#db5143'} />
}

export function Stage({ swapped, blue }: { swapped: boolean; blue: boolean }) {
  const front = swapped ? '芝麻' : '阿橘'
  const back = swapped ? '阿橘' : '芝麻'
  return <svg viewBox="0 0 620 306" aria-hidden="true" className={styles.stage}>
    <rect width="620" height="306" fill="url(#studio-wall)" />
    <path d="M350 0H620V306H350Z" fill="#e7c9a2" />
    <path d="M0 235H620V306H0Z" fill="#c89367" /><path d="M0 232H620" stroke="#ffebc4" strokeWidth="9" />
    <path d="M0 254H620M0 281H620M27 235L0 259M138 235L118 306M266 235L290 306M398 235L439 306M511 235L603 306" fill="none" stroke="#aa734d" strokeWidth="1.4" />
    <path d="M3 0H65L295 231H233ZM80 0H104L334 231H310Z" fill="#fff8dc" opacity=".33" />
    <rect x="0" width="38" height="247" fill="url(#studio-curtain)" />
    <rect x="317" width="51" height="247" fill="url(#studio-curtain)" />
    <rect x="337" width="38" height="250" fill="url(#studio-curtain)" />
    <path fill="#b68258" d="M403 22h78v8h-78z" />
    <path fill="none" stroke="#91613f" strokeWidth="5" strokeLinecap="round" d="M419 28v12m44-12v12" />
    <ellipse cx="177" cy="274" rx="99" ry="12" fill="#714521" opacity=".28" />
    <ellipse cx="487" cy="263" rx="118" ry="27" fill="#b95946" />
    <ellipse cx="487" cy="261" rx="105" ry="19" fill="none" stroke="#f2bf91" strokeWidth="2.5" strokeDasharray="5 5" />
    <use href="#studio-stool" x="177" y="205" />
    <Model name={front} blue={blue && front === '阿橘'} x={177} y={200} />
    <Model name={back} blue={blue && back === '阿橘'} x={488} y={254} />
    <path d="M72 49V25H96M258 25H282V49M282 212V236H258M96 236H72V212" stroke="#fffff4" strokeWidth="4" strokeLinecap="round" fill="none" />
    <g fill="#fff2d6">
      <rect x="26" y="256" width="78" height="37" rx="9" /><rect x="390" y="45" width="78" height="37" rx="9" />
    </g><g fill="#513623" textAnchor="middle" fontSize="24" fontWeight="600"><text x="65" y="283">{front}</text><text x="429" y="72">{back}</text></g>
  </svg>
}

export function Portrait({ name, blue, avatar }: { name: Name; blue?: boolean; avatar?: boolean }) {
  return <svg viewBox={avatar ? '-68 -155 136 136' : '-95 -184 190 220'} aria-hidden="true">
    <rect x="-95" y="-184" width="190" height="220" fill="url(#studio-wall)" />
    {!avatar && <use href="#studio-stool" y="5" />}
    <Model name={name} blue={blue} />
  </svg>
}
