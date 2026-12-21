import { bay, height, keys, sockets, width, type Assembly, type Display, type Motion } from './assembly'
import { modules, type Module } from './inventory'
import Screen from './Screen'
import s from './Machine.module.css'

const order = ['mdx', 'static', 'react', 'lid', 'assets', 'assistant'] as const

type Props = {
  part: Module
  closed: boolean
  motion: Motion | null
  installed: Assembly
  display: Display
  celebrate: boolean
}

function Socket({ id, target }: { id: Module; target: boolean }) {
  const { x, y, w } = sockets[id]
  return <g className={s.socket} data-target={target} transform={`translate(${x} ${y}) skewY(${id === 'assistant' ? -24 : 6})`}>
    {w > 100 ? <>
      <path d="M-201 19l106-57h298L95 21h-296z" stroke="currentColor" strokeWidth="2" strokeDasharray="5 6" fill="currentColor" fillOpacity=".06"/>
      <path d="M-199 26v9H95l107-59v-8M95 28v7" stroke="currentColor" opacity=".55"/>
      <text x="0" y="0" fontSize="20" fill="currentColor" fontWeight="bold" textAnchor="middle">+ {modules[id]}</text>
    </> : <>
      <rect x={id === 'assets' ? -22 : -32} y="-21" width={id === 'assets' ? 44 : 64} height="42" rx="6" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" fill="#1d302b"/>
      <path d="M-8 0H8M0-8V8" stroke="currentColor" strokeWidth="3"/>
    </>}
  </g>
}

function Guide({ motion }: { motion: Motion }) {
  const { x, y, id, dock } = motion
  const target = sockets[id]
  if (dock) return <g transform={`translate(${target.x} ${target.y})`} stroke="#acffca" strokeWidth="3">
    {[1,-1].map(sign => <path key={sign} transform={`scale(${sign} 1) translate(${target.w / 2 + 14} 0)`} d="M-7-25h10v50H-7"/>)}
  </g>
  const portY = target.y + (target.w > 100 ? 19 : 0)
  const line = `M${target.x} ${portY} Q${target.x} ${Math.max(portY, y) + 35} ${x} ${y}`
  return <g>
    <path d={line} stroke="#112921" strokeWidth="5"/>
    <path d={line} stroke="#8cd9b2" strokeWidth="2"/>
    <path d={line} stroke="#efffb2" strokeWidth="3" strokeDasharray="7 31" className={s.flow}/>
    <circle cx={target.x} cy={portY} r="5" fill="#abffcc" stroke="#195944" strokeWidth="2"/>
  </g>
}

function Sparks() {
  return <g className={s.sparks}>
    <g transform="translate(260 40)">
      <g style={{ transform: 'translateY(-14px)', animationDelay: '420ms' }}>
        <rect x="-76" y="-17" width="152" height="34" fill="#1e3930" stroke="#96ecb3" rx="7"/>
        <text y="6" textAnchor="middle" fontSize="18" fontWeight="bold" fill="#b5f6be">5/5 ONLINE</text>
      </g>
    </g>
    {[[-1, 0], [-.75, -.68], [-.35, -.94], [.35, -.94], [.75, -.68], [1, 0], [-.8, .6], [.8, .6]].map(([x,y], i) =>
      <g key={i} transform={`translate(${260 + 178*x} ${146 + 91*y})`}>
        <g style={{ transform: `translate(${x * 57}px,${y * 46}px)`, animationDelay: (300 + 32 * (i % 3)) + 'ms' }}>
          {i % 2 ? <use href="#jb-heart" transform="scale(1.6)" fill="#ff9560"/>
            : <path d="M-12 0-3-3 0-13 3-3 12 0 3 3 0 13-3 3z" fill="#fceca0"/>}
        </g>
      </g>)}
  </g>
}

export default function Computer({ part, installed, motion, closed, display, celebrate }: Props) {
  const { likes } = display
  const live = installed.react && installed.mdx
  const pieces = {
    mdx:
      <g transform="translate(60 484) skewY(6)">
        <path d="M9 14h286l99-51v15L300 31H9z" stroke="#282b26" fill="#242a28" strokeWidth="2"/>
        <path d="M294 0l109-59v21q0 5-7 10L293 26z" fill="#bd4820" stroke="#532b1c" strokeWidth="2"/>
        <path d="M1 3q0-4 8-8l91-50q7-4 18-4h277q14 0 4 6L295 3z" fill="url(#jb-amber)" stroke="#803215" strokeWidth="2"/>
        <path d="M32-5l84-48h236l-81 48z" fill="#913c20"/>
        <path d="M35-7l82-47h231L270-7z" fill="#f8e8c9" stroke="#8b4c2c" strokeWidth="1.2"/>
        <g transform="matrix(1 0 -1.74 1 116 -53)">
          <path d="M7 6h36v36H7z" fill="#ff783c"/><path d="M12 14h25v3H12zm0 7h16v3H12zm0 7h22v3H12z" fill="#272a25"/>
          <text x="53" y="25" fontWeight="800" fontSize="21" fill="#2a2c29">Index.mdx</text><path d="M54 33h128m-128 5h94" stroke="#afa385" strokeWidth="2"/>
          <path d="M195 7h28v33h-28z" fill="url(#jb-copper)"/>
        </g>
        <rect width="299" height="27" rx="6" fill="url(#jb-amber)" stroke="#6e301a" strokeWidth="2"/>
        <path d="M5 3h289" stroke="#ffcc79" strokeWidth="2"/>
        <path stroke="#b7451a" strokeWidth="3.5" d="M15 9v9m7-9v9m7-9v9m7-9v9m7-9v9m216-9v9m7-9v9m7-9v9m7-9v9"/>
        <rect x="69" y="6" width="155" height="15" rx="3" fill="#28312b"/><text x="147" y="17" fill="#fff1d2" textAnchor="middle" fontSize="10" letterSpacing="2">MDX • JS_CORE</text>
      </g>,
    static:
      <g transform="translate(60 393) skewY(6)">
        <path d="M10 19h289l101-55v9L300 33H10z" fill="#777565" stroke="#272c23" strokeWidth="2"/>
        <path d="M291 0l114-57v19q0 8-8 11L293 29z" fill="url(#jb-side)" stroke="#47463e" strokeWidth="1.8"/>
        <path d="M1 5q-2-5 5-9l95-52q6-3 16-3h274q22 0 10 7L298 5z" fill="url(#jb-top)" stroke="#494c42" strokeWidth="2"/>
        <path d="M29-10l70-39h264l-70 39z" fill="#a6a38f" stroke="#737162" strokeWidth="1.4"/>
        <path d="M37-10l63-34h250l-61 34z" fill="#303634"/>
        <path d="M65-7l53-31h197L261-7z" fill="#d6d1bf"/><path d="M76-11l78-46h197l-78 46z" fill="#fffef1" stroke="#7b786d" strokeWidth="1"/>
        <g transform="matrix(1 0 -1.7 1 159 -52)">
          <path d="M5 2h68v5H5z" fill="#1e3736"/><path d="M82 2h26v5H82z" fill="#ff6939"/>
          <path d="M5 15h76M5 21h109M5 27h88M5 33h62" stroke="#a5a598" strokeWidth="2.6"/>
          <path d="M126 2h54v32h-54z" fill="#496660"/><path d="m144 12-7 5 7 5m19-10 7 5-7 5m-6-14-7 19" stroke="#f3fcdd" strokeWidth="2"/>
        </g>
        <rect width="300" height="29" rx="7" fill="url(#jb-face)" stroke="#42443b" strokeWidth="2"/>
        <path d="M7 3h286" stroke="#fffef7" strokeWidth="2"/>
        <rect x="13" y="9" width="157" height="11" rx="5" fill="#676654"/><rect x="15" y="10" width="153" height="7" rx="3.5" fill="#222c29"/>
        <path d="M38 15h98" stroke="#aba691" strokeWidth="2"/>
        <text x="185" y="19" fill="#3b4037" fontSize="13" fontWeight="700">SidePages</text>
        <circle cx="278" cy="14" r="4.5" stroke="#777766" fill="#7be398"/>
        <path d="M320-1l62-34m-62 40 62-34" stroke="#58594e" strokeWidth="3.6"/>
      </g>,
    react:
      <g>
        <g transform="translate(60 305) skewY(6)" id="jb-layer-react">
          <path d="M2 2h298l107-59v9L300 12H8q-6 0-6-5z" fill="#104738" stroke="#16382f" strokeWidth="2"/>
          <path d="M4 0q-7 0 0-5l94-51q6-3 14-3h288q11 0 5 5L300 1H4z" fill="url(#jb-pcb)" stroke="#2b493b" strokeWidth="2"/>
          <path d="M15-4l93-51h281l-93 51z" stroke="#9bce9c" strokeWidth="1"/>
          <path d="M26 5h247" stroke="#4d9b7c" strokeWidth="2"/>
          <path d="M45 1h69v10H45zM119 1h28v10h-28zm81 0h65v10h-65z" fill="url(#jb-pins)"/>
          <g stroke="#a4d69a" strokeWidth="1.5">
            <path d="M40-9h48l32-17h33M58-6h54l22-12h28M48-17h32l29-16h57M129-50h45l11 5h25M109-45h42l13 5h28M202-6h50l12-6h41M224-18h36l17-9h55M237-23h15l22-12h71M235-39h40l20-11h52"/>
            <path d="M48-13h37l30-16h34m93 14h30l16-8h39m-77-7h11l15-9h45" stroke="#e3c86b"/>
          </g>
          <use href="#jb-hole" x="23" y="-6"/><use href="#jb-hole" x="111" y="-54"/><use href="#jb-hole" x="379" y="-53"/><use href="#jb-hole" x="290" y="-5"/>
          <use href="#jb-capacitor" x="86" y="-33"/><use href="#jb-capacitor" x="105" y="-33"/><use href="#jb-capacitor" x="311" y="-33"/><use href="#jb-capacitor" x="333" y="-33"/>
          <path d="M103-9l10-6h24l-9 6zm162-9 12-6h29l-11 6z" fill="#273631" stroke="#132b25" strokeWidth="3"/>
          <g transform="translate(196 -30)">
            <path d="M-81 13l60-33h111v9L30 22H-81z" fill="#172824" stroke="#112d24" strokeWidth="2"/>
            <path d="M-78 12l57-32H88L30 12z" fill="#485c50" stroke="#f3cd75" strokeWidth="5" strokeDasharray="2 5"/>
            <path d="M-64 6l47-27h92v6L29 13h-93z" fill="#203329" stroke="#12261f" strokeWidth="2"/>
            <path d="M-64 6l47-27h92L29 6z" fill="url(#jb-slab)" stroke="#90bda4"/>
            <g transform="matrix(1 0 -.94 .61 4 -8)" stroke="#92e7e3" strokeWidth="1.7">
              <ellipse rx="20" ry="7"/><ellipse rx="20" ry="7" transform="rotate(60)"/><ellipse rx="20" ry="7" transform="rotate(-60)"/><circle r="3.5" fill="#92e7e3" stroke="none"/>
            </g>
          </g>
          <g><ellipse cx="67" cy="-21" rx="5" ry="3" fill="#c5fd99"/><path d="M316-12l22-12" stroke="#eec67d" strokeWidth="4"/></g>
        </g>
        {live && likes.some(Boolean) && <path key={likes.join()} className={s.pulse} d="M62 307l114-45 138 17 121 7" stroke="#fff9a6" strokeWidth="4"/>}
      </g>,
    assets:
      <g transform="translate(320 129) skewY(6)" id="jb-meter">
        <rect x="-21" y="-17" width="42" height="34" rx="6" fill="#393e36" stroke="#aaa797" strokeWidth="2"/>
        <rect x="-17" y="-13" width="34" height="25" rx="3" fill="#fcf1c4"/>
        <path d="M-13 3q13-19 26 0" stroke="#6a6956" strokeWidth="3" strokeDasharray="1 3"/><path d="M8-2l5 5" stroke="#ed7036" strokeWidth="3"/>
        <g transform="translate(0 8)"><path id="jb-needle" d="M0 0v-14" stroke="#d95123" strokeWidth="2" className={s.needle} transform={display.assets === 2 ? "rotate(-26)" : "rotate(26)"}/><circle r="2.6" fill="#3a382f"/></g>
      </g>,
    assistant:
      <g transform="translate(412 174) skewY(-24)">
        <rect x="-30" y="-22" width="60" height="45" rx="5" fill="#66519b" stroke="#312d44" strokeWidth="2"/>
        <path d="M-27-19v37h54" stroke="#c4a7ff" strokeWidth="2"/>
        <rect x="-24" y="-19" width="56" height="38" rx="5" fill="url(#jb-lilac)" stroke="#473672"/>
        <path d="M-22 12v-25q0-4 4-4h44" stroke="#e2d2ff" strokeWidth="1.5"/>
        <path d="M-11-12h28v17H5l-7 6V5h-9z" fill="#fff7fb"/>
        <path d="M-5-4h1m6 0h1m6 0h1" stroke="#6748a0" strokeWidth="3"/>
        <circle cx="24" cy="12" fill="#bffadb" r="2"/>
      </g>,
    lid:
      <g transform="translate(60 61) skewY(6)">
        <path d="M16 154h276l96-57v12l-92 58H16z" fill="#4e5249" stroke="#282d28" strokeWidth="2"/>
        <path d="M276 1l108-59q20-6 23 12v133q0 15-13 22l-103 55z" fill="url(#jb-side)" stroke="#42473c" strokeWidth="2.3"/>
        <path d="M6 4l96-54q13-9 25-9h261q11 0 15 5L294 10z" fill="url(#jb-top)" stroke="#4c5148" strokeWidth="2"/>
        <path d="M50 0l90-50h213L264 0" stroke="#b2b2a1"/>
        <g transform="matrix(1 0 -1.78 1 145 -45)">
          <rect width="120" height="33" fill="url(#jb-vent)" opacity=".87"/>
          <path d="M132 2h47m-47 5h47m-47 5h47" stroke="#787d71" strokeWidth="2.7"/>
        </g>
        <g transform="translate(303 0) skewY(-29)">
          <path d="M7 0v148M85 0v146" stroke="#7d7b69" strokeWidth="1.3"/>
          <path d="M9 0v148M87 0v145" stroke="#e4dfcc" strokeWidth="1.5" opacity=".8"/>
          <rect x="16" y="18" width="62" height="70" rx="1" fill="url(#jb-vent)"/>
          <rect x="16" y="80" width="65" height="48" rx="5" fill="#383831" stroke="#797463" strokeWidth="2"/>
          <rect x="21" y="85" width="55" height="38" rx="2" fill="url(#jb-pins)"/>
          <rect x="20" y="95" width="57" height="19" fill="#1d2724"/>
          <use href="#jb-nut" x="94" y="11"/><use href="#jb-nut" x="94" y="138"/>
        </g>
        <rect width="300" height="165" rx="19" fill="url(#jb-face)" stroke="#33392f" strokeWidth="2.5"/>
        <path d="M4 142V21Q4 4 21 4H279q13 0 16 11" stroke="#fffef3" strokeWidth="3.6"/>
        <path d="M4 148q2 13 16 13h260q14 0 16-16" stroke="#acaa96" strokeWidth="2.2"/>
        <use href="#jb-nut" x="12" y="12"/><use href="#jb-nut" x="288" y="12"/><use href="#jb-nut" x="12" y="153"/><use href="#jb-nut" x="288" y="153"/>
        <g>
          <rect x="19" y="13" width="211" height="134" rx="19" fill="#a39f8b" stroke="#fff9ef" strokeWidth="2"/>
          <rect x="21" y="15" width="207" height="129" rx="17" fill="#45493e" stroke="#636756" strokeWidth="2"/>
          <path d="M30 34Q31 22 44 22q80-5 160 0 14 1 15 13 5 46 0 88-1 12-14 13-79 6-161 0-13-1-14-14-5-43 0-88Z" fill="url(#jb-screen)" stroke="#131916" strokeWidth="4"/>
          <Screen {...{part, installed, display}}/>
          <rect x="31" y="23" width="187" height="112" rx="15" fill="url(#jb-scan)"/>
          <path d="M36 84Q28 28 47 27Q149 17 200 26Z" fill="url(#jb-glass)"/>
        </g>
        <rect x="238" y="23" width="44" height="36" rx="6" fill="#393f38" stroke="#c1bbaa" strokeWidth="2"/>
        <path d="M248 35v12m8-12v12m8-12v12m8-12v12" stroke="#d3ad6c" strokeWidth="4"/>
        <g transform="translate(260 86)">
          <rect x="-21" y="-19" width="42" height="41" rx="9" fill="#504b3f" stroke="#fff7dd" strokeWidth="2"/>
          <g key={likes[0]} className={likes[0] ? s.keycap : undefined}><rect x="-18" y="-17" width="36" height="36" rx="7" fill="#a73b1c" stroke="#452619"/><rect x="-18" y="-18" width="34" height="32" rx="7" fill="url(#jb-amber)" stroke="#ac431c" strokeWidth="1.25"/>
            <path d="M-15 7v-18q0-4 5-4H9" stroke="#ffcd87" strokeWidth="2"/><use href="#jb-heart" x="-1" y="-2" fill="#fff4d3"/>
          </g>
        </g>
        <path d="M247 120h25m-25 5h25m-25 5h25" stroke="#878672" strokeWidth="2.6"/>
        <circle cx="246" cy="144" r="3" fill="#3d483c"/><circle opacity={live ? 1 : 0} cx="246" cy="144" r="2.4" fill="#60db84"/>
        <text x="254" y="148" fontWeight="800" fontSize="10.5" fill="#474b43">JZ·01</text>
      </g>,
  }
  const layers = motion ? [...order.filter(id => id !== motion.id), motion.id] : order
  function layer(id: typeof order[number]) {
    if (id === 'lid') return <g key={id} className={s.lid}>
      {pieces.lid}
      {!closed && (['assets','assistant'] as const).map(key => !installed[key] || motion?.id === key
        ? <Socket key={key} id={key} target={motion?.id === key}/> : null)}
    </g>
    const socket = sockets[id]
    const held = motion?.id === id
    const pose = held ? motion : installed[id]
      ? { x: socket.x, y: socket.y + (closed ? socket.fold : 0), scale: 1 }
      : { ...bay(id), scale: socket.scale }
    const transform = `translate(${pose.x}px, ${pose.y}px) scale(${pose.scale}) translate(${-socket.x}px, ${-socket.y}px)`
    return <g key={id}>
      {held && <Guide motion={motion}/>}
      <g className={s.piece} data-piece={id} data-held={held}
        style={{ transform }}>
        {pieces[id]}
      </g>
    </g>
  }

  return <svg viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round" fontFamily="Menlo,monospace">
      <defs>
        <linearGradient id="jb-face" x1=".2" y1="0" x2=".7" y2="1"><stop stopColor="#fffdf2"/><stop offset=".56" stopColor="#eeeada"/><stop offset=".94" stopColor="#dbd6c1"/><stop offset="1" stopColor="#c4bfaa"/></linearGradient>
        <linearGradient id="jb-side" x1="0" y1="0" x2="1" y2=".45"><stop stopColor="#c7c4af"/><stop offset=".8" stopColor="#a49e8a"/><stop offset="1" stopColor="#827e6c"/></linearGradient>
        <linearGradient id="jb-top" x1="0" y1="0" x2="1" y2=".4"><stop stopColor="#fffef3"/><stop offset="1" stopColor="#dedbcf"/></linearGradient>
        <linearGradient id="jb-amber" x1="0" y1="0" x2=".3" y2="1"><stop stopColor="#ffbd65"/><stop offset=".55" stopColor="#ff8335"/><stop offset="1" stopColor="#ee5023"/></linearGradient>
        <linearGradient id="jb-pcb" x1="0" y1=".1" x2=".85" y2="1"><stop stopColor="#80bda0"/><stop offset=".55" stopColor="#34826e"/><stop offset="1" stopColor="#105345"/></linearGradient>
        <linearGradient id="jb-screen" x1=".2" y1="0" x2=".7" y2="1"><stop stopColor="#162c2c"/><stop offset=".55" stopColor="#213c38"/><stop offset="1" stopColor="#0b201e"/></linearGradient>
        <linearGradient id="jb-glass" x1=".3" y1="0" x2=".5" y2="1"><stop stopColor="#d6fdef" stopOpacity=".21"/><stop offset=".85" stopColor="#d6fdef" stopOpacity="0"/></linearGradient>
        <linearGradient id="jb-slab"><stop stopColor="#272d29"/><stop offset=".45" stopColor="#515755"/><stop offset="1" stopColor="#2e3534"/></linearGradient>
        <pattern id="jb-scan" width="2" height="3" patternUnits="userSpaceOnUse"><path d="M0 1h2" stroke="#83c6ab" opacity=".085"/></pattern>
        <pattern id="jb-vent" width="8" height="45" patternUnits="userSpaceOnUse"><rect x="1" y="0" width="4.7" height="34" rx="2" fill="#4f5147"/><path d="M2 2v30" stroke="#262e28" strokeWidth="1.7"/><path d="M6 2v30" stroke="#fffbea" opacity=".63"/></pattern>
        <pattern id="jb-pins" width="8" height="13" patternUnits="userSpaceOnUse"><path d="M1 0h4v13H1z" fill="#ffcb69"/><path d="M2 1v11" stroke="#ffe9ae"/></pattern>
        <pattern id="jb-copper" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 2h6" stroke="#d5af70" strokeWidth="1.7"/></pattern>
        <filter id="jb-shadow" x="-50%" y="-60%" width="200%" height="220%"><feGaussianBlur stdDeviation="12"/></filter>
        <g id="jb-nut"><circle r="4.3" fill="#827f70" stroke="#fffbe6"/><circle cy=".5" r="2.8" fill="#ccc6af"/><path d="m-1.5-1 3 3" stroke="#535449" strokeWidth="1.4"/></g>
        <g id="jb-hole"><ellipse rx="6" ry="2.6" fill="#edc07f" stroke="#203e32"/><ellipse rx="3.3" ry="1.4" fill="#222f26"/></g>
        <g id="jb-capacitor"><ellipse rx="11" ry="5.5" fill="#263c35" opacity=".6"/><path d="M-8 0v-15H8V0q0 4-8 4t-8-4" fill="url(#jb-slab)" stroke="#192923"/><path d="M-6-13v12" stroke="#b9c4b3" strokeWidth="2"/><ellipse cy="-15" rx="8" ry="3.7" fill="#e7e5d9" stroke="#454f47"/><path d="m-2-17 4 4m-6-1 8-2" stroke="#878974" strokeWidth="1"/></g>
        <g id="jb-pcat">
          <path d="M-9-8h3v1h1v1h1v1h8v-1h1v-1h1v-1h3V4H8v2H6v1H4v1h-8V7h-2V6h-2V4h-1z" fill="currentColor"/>
          <path fill="var(--ear,#f4864e)" d="M-8-7h1v1h1v1h1v1h-3zM8-7H7v1H6v1H5v1h3z"/>
          <path fill="var(--fur,#fff1c1)" d="M-7 3h3V2H4v1h3v2H5v1H3v1h-6V6h-2V5h-2z"/>
          <path fill="var(--mark,#b75529)" d="M-3-5h1v2h-1zM-1-5h2v3h-2zM2-5h1v2H2zM-9 0h2v1h-2zM7 0h2v1H7z"/>
          <path fill="#172c27" d="M-5-1h2v3h-2zM3-1h2v3H3zM-1 2h2v1h-2zM-.5 3h1v1h-1zM-2 4h1.5v.7H-2zM.5 4H2v.7H.5z"/>
          <path fill="#fffde1" d="M-5-1h1v1h-1zM3-1h1v1H3z"/><path fill="#fa8b69" d="M-7 2h2v1h-2zM5 2h2v1H5z"/>
        </g>
        <path id="jb-heart" d="M-6-3h1v-2h4v1h2v-1h4v2h1v4H5v1H4v1H3v1H2v1H1v1h-2V5h-1V4h-1V3h-1V2h-1V1h-1z"/>
        <clipPath id="jb-frame"><rect x="31" y="23" width="187" height="112" rx="15"/></clipPath>
        <linearGradient id="jb-lilac" x1="0" y1="0" x2=".3" y2="1"><stop stopColor="#c2adfe"/><stop offset="1" stopColor="#805ac5"/></linearGradient>
      </defs>
      <path d="m59 501 309 38 112-47-308-40z" fill="#000000" opacity=".31" filter="url(#jb-shadow)"/>
      <g className={s.leads} stroke="#85887d" strokeWidth="1" strokeDasharray="4 5" opacity=".8">
        <path d="M78 200v277M344 235v273M450 175v280M184 170v276"/>
      </g>
      {keys.map((id, i) => <g key={id} className={s.pocket} data-highlight={motion?.id === id || !installed[id]}
        transform={`translate(${bay(id).x} ${bay(id).y})`}>
        <rect x="-48" y="-30" width="96" height="80" rx="12" stroke="currentColor" fill="#111c19" fillOpacity=".7"/>
        <path d="M-41-20v-3h4m74 0h4v3m0 60v3h-4m-74 0h-4v-3" stroke="currentColor" strokeWidth="1.6"/>
        {installed[id] && <text x="0" y="17" textAnchor="middle" fill="currentColor" fontSize="18" letterSpacing="1">0{i+1}</text>}
      </g>)}
      {!closed && keys.filter(id => sockets[id].w > 100 && (!installed[id] || motion?.id === id)).map(id =>
        <Socket key={id} id={id} target={motion?.id === id}/>)}
      {layers.map(layer)}
      <g className={s.leads} stroke="#c0cfc1">
        <path d="M510 216h-30l-44-31M508 73h-27l-56 56h-86M27 301h27l39-14h76M510 407h-27l-50 0-29 22h-78M27 489h25l32 9H145" strokeDasharray="3 3"/>
        <g fill="#c2d2bf"><circle cx="436" cy="185" r="3"/><circle cx="339" cy="129" r="3"/><circle cx="169" cy="287" r="3"/><circle cx="326" cy="429" r="3"/><circle cx="145" cy="498" r="3"/></g>
      </g>
      {celebrate && <Sparks/>}
    </svg>
}
