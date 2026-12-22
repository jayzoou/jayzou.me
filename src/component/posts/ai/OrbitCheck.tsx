import { useState } from 'react'
import { Choices, Lab } from '../js-core/Reading'

// Four independent WebKit runs at 320 × 568. Don't interpolate between measured settings.
const readings = {
  '1.6 倍': { '22°': 322, '14°': 323 },
  '1.18 倍': { '22°': 320, '14°': 320 },
} as const

export default function OrbitCheck() {
  const [scale, setScale] = useState<keyof typeof readings>('1.6 倍')
  const [turn, setTurn] = useState<keyof typeof readings[typeof scale]>('22°')
  const peak = readings[scale][turn]
  return <Lab title="WebKit 实测记录 · 320 px">
    <Choices label="倍率" options={['1.6 倍', '1.18 倍']} value={scale} onChange={setScale} />
    <Choices label="角度" options={['22°', '14°']} value={turn} onChange={setTurn} />
    <div role="status" aria-atomic="true">
      最宽 <strong>{peak} px</strong>，{peak > 320 ? '超出 ' + (peak - 320) + ' px' : '未超出'}。<br />
      动画结束后为 320 px。
    </div>
  </Lab>
}
