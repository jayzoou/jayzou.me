// 阿橘的头像和桌前插画共用同一块像素画。
function Face() {
  return <g stroke="none">
    <path fill="#201928" d="M1 0h4v2h3v2h3v2h10V4h3V2h3V0h4v10h1v12h-2v2h-3v2h-4v1H9v-1H5v-2H2v-2H0V10h1z"/>
    <path fill="#ff9b43" d="M2 1h3v2h2v2h3v2h12V5h3V3h2V1h3v10h1v10h-2v2h-3v2H6v-2H3v-2H1V11h1z"/>
    <path fill="#ffcd7c" d="M2 1h3v2H3v8H2zm25 0h3v2h-3zm-4 6h4v1H5V7h4V5h2v1h11V5h1zM1 11h2v5H1zm28 0h2v5h-2z"/>
    <path fill="#a84e33" d="M4 5h1v1h2v2h1v1H4zm24 0h-1v1h-2v2h-1v1h4z"/>
    <path fill="#ffad9c" d="M4 7h1v1h2v1H4zm24 0h-1v1h-2v1h3z"/>
    <path fill="#d96832" d="M10 7h3v3h-2V9h-1zm5 0h3v5h-2v-1h-1zm6 0h3v2h-1v1h-2zM1 13h4v2H1zm0 4h3v2H1zm26-4h4v2h-4zm1 4h3v2h-3z"/>
    <path fill="#ffdb9b" d="M6 16h7v1h7v-1h7v5h-1v2h-3v2H9v-2H6z"/>
    <path fill="#fff0cd" d="M4 18h7v1h3v-2h5v2h3v-1h6v4h-2v1h-3v2h-1v1H10v-1H7v-2H5v-1H4z"/>
    <g fill="#241e30">
      <path d="M8 12h3v1h1v4h-1v1H8v-1H7v-4h1zm14 0h3v1h1v4h-1v1h-3v-1h-1v-4h1z"/>
      <path d="M15 18h3v1h-1v1h2v-1h1v2h-3v-1h-1v1h-3v-2h1v1h2v-1h-1z"/>
    </g>
    <path fill="#fff9df" d="M8 13h2v2H8zm14 0h2v2h-2z"/>
    <path fill="#ff8a83" d="M5 18h3v1H5zm20 0h3v1h-3zm-10-1h3v1h-3z"/>
  </g>
}

export function Cat() {
  return <svg className="cat" viewBox="0 0 32 27" shapeRendering="crispEdges" aria-hidden="true"><Face/></svg>
}

export function NightDesk() {
  return <div className="art" aria-hidden="true"><svg viewBox="0 0 124 76" shapeRendering="crispEdges">
    <g fill="#ffca6d">
      <path d="M18 24h1v2h2v1h-2v2h-1v-2h-2v-1h2zm72-13h1v2h2v1h-2v2h-1v-2h-2v-1h2zM104 38h1v2h2v1h-2v2h-1v-2h-2v-1h2z"/>
      <path d="M29 13h1v1h-1zm50 9h1v1h-1zm-7-15h1v1h-1zm41 23h1v1h-1z"/>
    </g>
    <path fill="#86c7d4" d="M7 36h1v1H7zm31-17h1v1h-1zm13-9h1v1h-1zm62 40h1v1h-1zm-8-32h2v2h-2zM25 37h2v2h-2z"/>
    <path fill="#6b7ca3" d="M34 5h1v2h2v1h-2v2h-1V8h-2V7h2zm66 22h1v1h-1zm-6 7h2v2h-2zM13 48h2v2h-2zm2-36h1v1h-1z"/>
    <g className="thought">
      <path fill="#5c7092" d="M61 7h17v1h2v2h1v10h-2v2H67v2h-2v2h-3v-4h-3v-2h-1V9h1V8h2z"/>
      <path fill="#222e45" d="M61 8h17v1h1v1h1v9h-2v2H66v2h-2v1h-1v-3h-3v-2h-1v-9h1V9h1z"/>
      <path fill="#99edd0" d="M63 13h3v3h-3zm5 0h3v3h-3zm5 0h3v3h-3z"/>
    </g>
    <path fill="#222634" d="M8 65h105v2H8zm14 4h18v1H22zm65 0h16v1H87z"/>
    <path fill="#58607a" d="M10 64h100v1H10z"/>
    <path fill="#3a2b32" d="M32 64h-6v-1h-5v-2h-2v-4h-2V46h2v-3h5v2h2v10h6z"/>
    <path fill="#eb7738" d="M34 63H24v-2h-4v-4h-2V46h2v-2h4v2h1v10h9z"/>
    <path fill="#ffa64d" d="M32 60H22v-3h-2V46h3v10h2v1h7z"/>
    <path fill="#ffdc95" d="M18 49v-3h2v-2h4v2h1v3z"/>
    <path fill="#b64a28" d="M18 51h7v2h-7zm2 6h5v2h-5z"/>
    <path fill="#e37535" d="M29 64V51h3v-6h25v4h4v15z"/>
    <path fill="#ffac51" d="M30 62V51h3v-5h19v16z"/>
    <path fill="#ffd28c" d="M39 48h14v14H38V51h1z"/>
    <path fill="#fff0cf" d="M42 49h12v14H40V52h2z"/>
    <g transform="translate(28 21) scale(1.125)"><Face/></g>
    <path fill="#ffbc65" d="M29 51h4v-3h3v8h-4v6h-3zM34 58h9v5h-9z"/>
    <path fill="#d5652d" d="M29 53h4v2h-4zm0 4h4v2h-4z"/>
    <path fill="#ffedc8" d="M34 64v-4h2v-1h6v1h2v4z"/>
    <path fill="#be8759" d="M37 62h1v2h-1zm3 0h1v2h-1z"/>
    <path fill="#101422" d="M57 40h34v5h-1v5h-1v5h-1v5h-1v4H44v-4h9v-5h1v-5h1v-5h1v-4h1z"/>
    <path fill="#8b98b8" d="M57 41h33v4h-1v5h-1v5h-1v5h-1v3H45v-2h9v-5h1v-5h1v-5h1z"/>
    <path fill="#46567a" d="M59 42h30v3h-1v5h-1v5h-1v5h-1v2H55v-5h1v-5h1v-5h1v-4h1z"/>
    <path fill="#364666" d="M85 42h4v3h-1v5h-1v5h-1v5h-1v2H58v-2h7v-3h5v-4h5v-4h5v-4h5z"/>
    <path fill="#9df2d5" d="M67 48h2v2h2v2h-2v2h-2v2h-2v-2h2v-2h2v-2h-2zm5 6h6v2h-6z"/>
    <path fill="#536283" d="M45 63h41v1H45z"/>
    <path fill="#f5c989" d="M93 54h10v2h3v6h-3v1h-1v1h-8v-1h-1zm10 3v3h2v-3z" fillRule="evenodd"/>
    <path fill="#fff1c9" d="M93 54h10v1H93zm1 2h2v6h-2z"/>
    <path fill="#ad6645" d="M94 55h8v1h-8z"/>
    <path fill="#f18059" d="M97 58h1v1h1v-1h1v2h-1v1h-1v-1h-1z"/>
    <path fill="#8590aa" d="M96 52v-3h1v-3h1v3h-1v3zm3 0v-2h1v-2h1v2h-1v2z"/>
  </svg></div>
}

export function NightLibrary() {
  return <div className="art" aria-hidden="true"><svg viewBox="0 0 124 76" shapeRendering="crispEdges">
    <path fill="#93dabc" d="M17 18h2v3h3v2h-3v3h-2v-3h-3v-2h3zM90 31h1v2h2v1h-2v2h-1v-2h-2v-1h2zM63 9h2v2h-2zM114 25h2v2h-2zM25 12h1v1h-1z"/>
    <path fill="#f9c882" d="M91 12h2v2h2v2h-2v2h-2v-2h-2v-2h2zM7 39h2v2H7zM54 17h2v2h-2zM109 53h2v2h-2z"/>
    <path fill="#506080" d="M8 64h105v2H8zM21 70h20v1H21zM77 70h15v1H77zM69 14h1v1h-1zM29 27h2v2h-2z"/>
    <g transform="translate(13 38)">
      <path fill="#408577" d="M0 17h26v9H0z"/><path fill="#cadaca" d="M3 19h23v5H3z"/>
      <path fill="#8573b9" d="M4 9h27v8H4z"/><path fill="#f0d5a8" d="M4 11h24v4H4z"/>
      <path fill="#cc8954" d="M2 0h24v9H2z"/><path fill="#f7dda9" d="M5 2h21v5H5z"/>
    </g>
    <path fill="#fa9247" d="M42 41h34v23H42z"/>
    <g transform="translate(39 17) scale(1.23)"><Face/></g>
    <path fill="#235569" d="M32 48h23v2h10v-2h23v16H32z"/>
    <path fill="#faf0cb" d="M34 45h16v1h6v2h4v15h-4v-2h-7v-1H34z"/>
    <path fill="#dbdbba" d="M86 45H70v1h-6v2h-4v15h4v-2h7v-1h15z"/>
    <path fill="#b59168" d="M38 49h14v1H38zM38 53h17v1H38zM38 56h9v1h-9zM68 53h13v1H68zM68 56h10v1H68z"/>
    <path fill="#309779" d="M68 49h14v2H68z"/>
    <path fill="#368e79" d="M98 33h4v-2h4v-4h2V14h-2v-3h-4V9H89v2h-4v3h-2v13h2v4h4v2h2v4h3v-2h4z"/>
    <path fill="#c1ffdf" d="M88 20h3v2h2v2h2v-3h2v-2h2v-2h2v-2h3v4h-2v2h-2v2h-2v2h-2v2h-4v-2h-2v-2h-2z"/>
  </svg></div>
}
