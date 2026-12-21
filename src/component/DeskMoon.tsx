import { useId } from 'react'

const radius = 8.5

// The outer limb is a semicircle. A projected half-ellipse closes the
// illuminated region on the same side for a crescent, opposite for a gibbous moon.
function litOutline(lit: number) {
  const edge = radius * (1 - 2 * lit)
  const limb = `M0 ${-radius}A${radius} ${radius} 0 0 1 0 ${radius}`
  if (Math.abs(edge) < .001) return limb + 'Z'
  return limb + `A${Math.abs(edge)} ${radius} 0 0 ${edge > 0 ? 0 : 1} 0 ${-radius}Z`
}

export default function DeskMoon({ lit, waning, glow = false }: { lit: number; waning: boolean; glow?: boolean }) {
  const id = useId()
  if (lit <= .008) return null
  const light = lit >= .992 ? 1 : lit
  // A slight tilt lifts the horns. Keep the light on the right while waxing,
  // and mirror the whole figure, including its diffuse glow, while waning.
  const tilt = 32 * (1 - light)
  return <g transform={`scale(${waning ? -1 : 1} 1) rotate(${tilt})`}>
    {glow && <>
      <radialGradient id={id}>
        <stop stopColor="#ffefc5" stopOpacity=".32" />
        <stop offset="1" stopColor="#dce8ff" stopOpacity="0" />
      </radialGradient>
      <circle cx={radius * (1 - light)} r={7 + 12 * light} opacity={Math.sqrt(light)} fill={`url(#${id})`} />
    </>}
    <path d={litOutline(light)} fill="#fff9e3" />
  </g>
}
