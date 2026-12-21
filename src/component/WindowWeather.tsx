import type { ReactNode } from 'react'
import type { Sky } from '../../shared/deskWeather'
import { rainy } from '../lib/deskEnvironment'
import s from './WindowWeather.module.css'

// Repeat each row one window-height away for a seamless loop. Animate two
// groups rather than starting a separate animation for every drop or flake.
function Rain({ sky }: { sky: Sky }) {
  const heavy = sky === 'showers' || sky === 'storm'
  const count = heavy ? 28 : sky === 'drizzle' ? 9 : 16
  return <>
    {[0, 1].map(layer => <g key={layer} className={layer ? s.near : s.far}
      stroke={layer ? '#d9f5ff' : '#add9ee'} strokeWidth={layer ? 1.1 : .8} opacity={layer ? .76 : .52}>
      <path d={Array.from({ length: count }, (_, i) => {
        const x = 58 + (i * 37 + layer * 13) % 95
        const y = -12 + (i * 19 + layer * 28) % 54
        const length = (heavy ? 7 : 3) + i % 4
        const streak = 'l' + (-length / 3).toFixed(2) + ' ' + length
        return 'M' + x + ' ' + y + streak + 'M' + (x + 18) + ' ' + (y - 54) + streak
      }).join('')} />
    </g>)}
    {[[[76, 7], [119, 24]], [[108, 12], [130, 4]]].map((pair, i) =>
      <g key={i} className={s.bead} style={{ animationDelay: -i * 3.7 + 's' }}>
        {pair.map(([x, y], j) => <g key={x} transform={`translate(${x} ${y}) scale(${j ? .7 : 1})`}>
          <path d="M0-4Q-4 1 0 2Q4 1 0-4" stroke="#bde5f4" fill="#799dbb" fillOpacity=".4" strokeWidth=".7" />
          <path d="M-.8 0v.5" stroke="white" strokeWidth="1" />
        </g>)}
      </g>)}
  </>
}

// Two paths per depth at most, including the duplicate row for wrapping.
const snowLayers = [0, 1].map(layer => {
  let flakes = ''
  let powder = ''
  for (let i = 0; i < 16; i++) {
    const x = 58 + (i * 23 + layer * 15) % 81
    const y = -12 + (i * 17 + layer * 37) % 54
    for (const row of [y, y - 54]) {
      const point = 'M' + x + ' ' + row
      if (layer && i % 5 === 0) flakes += point + 'm0-2.6v5.2m-2.3-3.9l4.6 2.6m0-2.6-4.6 2.6'
      else powder += point + 'h.01'
    }
  }
  return { flakes, powder }
})

function Snow() {
  return <g data-snow="">
    {[0, 1].map(layer => <g key={layer} className={layer ? s.flakes : s.powder} opacity={layer ? 1 : .7}>
      <path d={snowLayers[layer].powder} stroke="#fff" strokeLinecap="round" strokeWidth={layer ? 2.9 : 1.7} />
      {layer === 1 && <path d={snowLayers[layer].flakes} stroke="#fff" strokeWidth="1.1" />}
    </g>)}
    <path d="M58 39q11-5 22-2t17 0q10-3 17 0t23-1v6H58Z" fill="#ecf7ff" />
    <path d="M68 18h4m27 1h5m21 3h8" stroke="#deefff" strokeWidth="1.6" />
  </g>
}

// The nearby branches sit in front of the clouds but behind the drops on the pane.
export default function WindowWeather({ sky, night, children }: { sky?: Sky; night: boolean; children: ReactNode }) {
  if (!sky || sky === 'clear') return children
  const wet = rainy(sky)
  const soft = sky === 'clouds'
  return <g>
    {!soft && <path d="M57-13H139V42H57Z" fill={night ? '#141f43' : '#c4d9ec'} opacity={sky === 'fog' ? .65 : .16} />}
    <g className={s.bank} fill={night ? '#606c92' : wet ? '#859cb6' : '#e1ebf4'}>
      <path d="M43 0Q56-9 67-1Q74-11 85-4Q94-8 104 3Q116-5 127-2Q141-9 152-2V-18H43Z" />
      {!soft && <path d="M44 11Q51 3 60 8Q69-1 78 7Q86 4 91 11H44ZM105 15Q109 8 116 10Q122 1 132 7Q141 4 152 15Z"
        fill={night ? '#8793ae' : '#f1f8fc'} opacity={wet ? .45 : .75} />}
    </g>
    {children}
    {sky === 'fog' && <path d="M65 20h23m4-3h24M100 29h26m-55 4h30" stroke="#e0eef6" strokeWidth="2" opacity=".65" />}
    {wet && <Rain sky={sky} />}
    {sky === 'snow' && <Snow />}
  </g>
}

export function Sunlight({ x }: { x: number }) {
  const shift = (x - 115) * 1.65
  return <g data-sunlight="" className={s.beam}>
    <path d={`M61 43H92L${69 + shift} 65H${22 + shift}ZM97 43H135L${118 + shift} 65H${76 + shift}Z`} fill="#ffdf82" opacity=".32" />
    <path d="M20 61h23m58 2h15" stroke="#ffe5a6" strokeWidth="1.4" />
    <g fill="#fff2b7" className={s.dust}>
      <circle cx="123" cy="52" r="1.1" /><circle cx="112" cy="47" r=".7" />
      <circle cx="82" cy="51" r=".9" /><circle cx="71" cy="48" r=".65" />
    </g>
  </g>
}
