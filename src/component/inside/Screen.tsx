import { questions } from './evidence'
import type { Module } from './inventory'
import type { Assembly, Display } from './assembly'
import s from './Machine.module.css'

type Props = { part: Module; installed: Assembly; display: Display }

function Standby({ label }: { label: string }) {
  return <g textAnchor="middle" fill="#ffb575" fontWeight="bold">
    <g transform="translate(125 72) scale(2.5)">
      <use href="#jb-pcat" color="#bf965d"/>
      <path d="M-6 .4h4m4 0h4" stroke="#b99158" strokeWidth="3"/>
      <path d="M-5 1h2m6 0h2" stroke="#1d342d" strokeWidth=".8"/>
    </g>
    <text x="153" y="51" fill="#faefc2" fontSize="13" className={s.dream}>z Z</text>
    <text x="125" y="118" fontSize="16">{label}</text>
  </g>
}

function Readout({ part, installed, display }: Props) {
  const { likes, mdx, route, assets, question } = display
  const live = installed.react && installed.mdx
  if (part === 'assistant') return <g>
    <text x="47" y="48" fill="#dfc8ff" fontSize="13">{installed.assistant ? 'QWEN' : 'LOCAL SEARCH'}</text>
    <g transform="translate(68 86) scale(2.15)"><use href="#jb-pcat" color="#ffa947"/></g>
    <path d="M104 62h94v39h-94v-8l-10-6 10-6z" fill={installed.assistant ? '#deceff' : '#ace6c8'}/>
    <text x="150" y="87" textAnchor="middle" fill="#213330" fontSize="16" fontWeight="bold">{'§ ' + questions[question].section}</text>
    <g key={question} className={s.write} stroke="#93dabb" strokeWidth="4" strokeDasharray="6 5">
      <path d="M51 117h64m11 0h26m11 0h30"/>
    </g>
    {installed.assistant && <g className={s.dots} fill="#f2d8ff">
      {[0,1,2].map(i => <circle key={i} r="3" cx={168 + i * 12} cy="43" style={{ animationDelay: i * .13 + 's' }}/>)}
    </g>}
  </g>
  if (part === 'assets') return installed.assets ? <g fill="#a6f4bd">
    <text x="48" y="47" fontSize="13">{['BASELINE', 'PLUGIN', 'SPLIT'][assets]}</text>
    <text x="48" y="81" fontSize="25" fontWeight="bold" fill="#fff0c1">{assets === 2 ? '192404' : '220101'} B</text>
    <path d="M49 96h150" stroke="#122622" strokeWidth="12"/>
    <path d="M49 96h150" stroke="#a6f4bd" strokeWidth="11" strokeDasharray="5 3" strokeLinecap="butt" style={{ transformOrigin: '49px 96px', transform: 'scaleX(' + (assets === 2 ? .8742 : 1) + ')' }} className={s.bar}/>
    <text x="48" y="123" fontSize="13">{['47 REQ', '+0 B', '−12.58%'][assets]}</text>
  </g> : <Standby label="METER OFF"/>
  if (!installed.mdx) return <Standby label="INSERT MDX"/>
  if (part === 'mdx') return <g fill="#a6efc2" fontSize="14">
    <text x="47" y="48" fill="#ffbb76" fontWeight="bold">Index.mdx</text>
    <path d="M46 56h157" stroke="#739b84"/>
    <g key={mdx} className={s.write}>
      <text x="46" y="82" fill="#f9f2cf">{['<Heading3>', '<Counters/>', 'const a ='][mdx]}</text>
      <text x="46" y="103">{['  #heading-9', '→ React', 'createCounter()'][mdx]}</text>
      <rect x="46" y="115" width="9" height="4" className={s.caret}/>
    </g>
  </g>
  if (!installed.static && (part === 'static' || !live)) return <Standby label="NO HTML"/>
  if (part === 'static') return <g fontSize="14" fill="#faecca" textAnchor="middle" fontWeight="bold">
    <text x="124" y="48" fill="#a9f1bf">{route ? 'ROUTER' : 'SIDEPAGES'}</text>
    <g key={route}>
      <path d="M49 61h43v43H49z" fill="#ffe6ab"/><path d="M57 71h25m-25 9h20m-20 9h24" stroke="#755935" strokeWidth="3"/>
      <path d="M104 82h35m-8-8 8 8-8 8" stroke="#ffb670" strokeWidth="3" className={s.write}/>
      <g className={s.paper}>
        <rect x="153" y="60" width="46" height="44" rx="5" stroke="#a6e6bf" strokeWidth="2"/>
        <path d="M154 67h44" stroke="#a6e6bf" strokeWidth="2"/>
        <use href="#jb-pcat" color="#ffac51" transform="translate(176 86) scale(1.5)"/>
      </g>
    </g>
    <text x="70" y="123">{route ? 'Link' : 'MDX'}</text><text x="176" y="123">{route ? 'lazy' : 'HTML'}</text>
  </g>
  return <g className={!live ? s.frozen : undefined}>
    {likes.map((n, i) => <g key={i} transform={`translate(${79 + i * 89} 76)`}>
      <g transform="scale(2.81)" color={i ? '#c1cfcb' : '#ffa947'} className={i ? s.sesame : undefined}>
        <g key={n} className={n ? s.jump : undefined}><use href="#jb-pcat" /></g>
      </g>
      <use href="#jb-heart" x="-17" y="41" fill="#ff845d"/>
      <text x="-3" y="46" fill="#fff4c5" fontWeight="700" fontSize="16">{String(live ? n : 0).padStart(2,'0')}</text>
      {live && n > 0 && <g transform="translate(0 -32)"><g key={n} className={s.float}><use href="#jb-heart" fill="#ff7249"/></g></g>}
    </g>)}
    <path d="M40 84h7m-3-4v7m154-28h7m-3-4v7M119 49h7m-3-4v7M124 93h4m-2-2v4" stroke="#d9de92" strokeWidth="1.5"/>
    <g opacity={installed.assistant ? 1 : 0.25}><path d="M39 33h26v13H49l-5 4v-4h-5z" fill="#c2f3ca"/><path d="M45 39h2m4 0h2m4 0h2" stroke="#294435" strokeWidth="2.1"/></g>
    <text x="199" y="43" fill="#accabc" textAnchor="end" fontWeight="bold" fontSize="10" letterSpacing="1" >{live ? installed.static ? 'JS_CORE' : 'CLIENT JS' : 'HTML ONLY'}</text>
  </g>
}

export default function Screen(props: Props) {
  const { part, installed } = props
  return <g id="jb-display" clipPath="url(#jb-frame)">
    <Readout {...props}/>
    <rect key={part + Number(installed[part])} className={s.scan} x="30" y="21" width="190" height="12" fill="#bcffd9"/>
  </g>
}
