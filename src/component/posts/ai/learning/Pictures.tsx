import { useContext, useState, type ReactNode } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Experiment } from '../../js-core/Reading'
import { portrait, seatPixel, side, sigmoid, type Sample } from '../../../../lib/lab/catDoor'
import s from './Learning.module.css'

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <Experiment>
    <section className={'lesson-panel ' + s.lab} aria-label={title}>{children}</section>
  </Experiment>
}

export function Still({ children }: { children: ReactNode }) {
  return useContext(lessonMode) === 'read'
    ? <div className={s.still} data-knowledge-exclude>{children}</div>
    : null
}

// Keep the drawing and the classifier in sync, including changes in lighting.
export function Picture({ sample, selected, onSelect }: {
  sample: Sample; selected?: number; onSelect?: (pixel: number) => void
}) {
  const { pixels } = sample
  const paths = new Map<string, string>()
  for (let i = 0; i < pixels.length; i += 3) {
    const rgb = 'rgb(' + pixels.subarray(i, i + 3).join(',') + ')'
    const path = 'M' + (i / 3 % side) + ' ' + Math.floor(i / 3 / side) + 'h1v1h-1z'
    paths.set(rgb, (paths.get(rgb) ?? '') + path)
  }
  const seat = pixels[seatPixel] > pixels[seatPixel + 2] ? '红' : '蓝'
  return <svg className={s.cat} role="img" aria-label={(sample.label ? '阿橘' : '芝麻') + '坐在' + seat + '垫上'}
    viewBox="0 0 16 16" onClick={onSelect && (event => {
      const rect = event.currentTarget.getBoundingClientRect()
      const cell = (n: number) => Math.min(side - 1, Math.max(0, Math.floor(n * side)))
      onSelect((cell((event.clientY - rect.y) / rect.height) * side + cell((event.clientX - rect.x) / rect.width)) * 3)
    })}>
    <g shapeRendering="crispEdges">
      {Array.from(paths, ([fill, d]) => <path key={fill} d={d} fill={fill} />)}
    </g>
    {selected !== undefined && <g fill="none" transform={'translate(' + (selected / 3 % side) + ' ' + Math.floor(selected / 3 / side) + ')'}>
      <rect width="1" height="1" stroke="#111" strokeWidth=".45" />
      <rect width="1" height="1" stroke="#fff" strokeWidth=".22" />
    </g>}
  </svg>
}

const features = [['额头', (4 * side + 7) * 3], ['眼睛', (7 * side + 4) * 3], ['坐垫', seatPixel]] as const

export function Pixels() {
  const [pixel, select] = useState(seatPixel)
  const [blue, swap] = useState(false)
  const sample = portrait('阿橘', blue ? '蓝' : '红')
  return <Panel title="放大一个像素">
    <div className={s.head}><strong>点图里任意一格</strong><small>第 {Math.floor(pixel / 3 / side) + 1} 行，第 {pixel / 3 % side + 1} 列</small></div>
    <div className={s.lens}>
      <Picture sample={sample} selected={pixel} onSelect={select} />
      <div className={s.channels} aria-live="polite">
        {['红', '绿', '蓝'].map((name, i) => <div key={name}>
          {name}<span><i style={{ width: sample.input[pixel + i] * 100 + '%' }} /></span>{sample.pixels[pixel + i]}
        </div>)}
      </div>
    </div>
    <div className={s.actions}>
      {features.map(([name, index]) => <button key={index} type="button" aria-pressed={index === pixel} onClick={() => select(index)}>{name}</button>)}
      <button type="button" onClick={() => swap(!blue)}>{blue ? '换红垫' : '换蓝垫'}</button>
    </div>
  </Panel>
}

const curve = Array.from({ length: 101 }, (_, i) =>
  (i ? 'L' : 'M') + (16 + 2.6 * i).toFixed(1) + ' ' + (78 - 68 * sigmoid(0.16 * i - 8)).toFixed(2)).join('')

function Curve({ scores }: { scores: number[] }) {
  return <svg className={s.curve} role="img" viewBox="0 0 300 100"
    aria-label="横轴是总分，纵轴是输出。总分在零附近时曲线最陡，两端渐渐变平。">
    <path d="M16 10H276M16 44H276M16 78H276M146 4V82" stroke="var(--lab-line)" strokeDasharray="3 3" />
    <path d={curve} fill="none" stroke="currentColor" strokeWidth="2" />
    <g fill="var(--color-muted)" fontSize="13">
      <text x="3" y="15">1</text><text x="3" y="81">0</text>
      <text x="16" y="96">−8</text><text x="142" y="96">0</text><text x="226" y="96">总分 →</text>
      <text x="270" y="96">8</text><text x="20" y="30">输出 ↑</text>
      {!scores.length && <>
        <text x="62" y="58">两头平</text><text x="161" y="52">中间陡</text>
      </>}
    </g>
    {scores.map((score, i) => <circle key={i} cx={146 + score * 16.25} cy={78 - 68 * sigmoid(score)}
      fill={i ? 'var(--color-info)' : 'var(--color-danger)'} r={i ? 4 : 6.5} stroke="var(--color-bg)" />)}
  </svg>
}

const cushions = (['红', '蓝'] as const).map(seat => {
  const { input } = portrait('阿橘', seat)
  return { seat, r: input[seatPixel], b: input[seatPixel + 2] }
})
const defaults = [2, -2, 0]
export function Neuron() {
  const [parameters, update] = useState(defaults)
  const [red, blue, offset] = parameters
  const scores = cushions.map(({ r, b }) => red * r + blue * b + offset)
  return <>
    <Still><Curve scores={[]} /></Still>
    <Panel title="只看一个像素的神经元">
      <div className={s.head}><strong>光加偏置，蓝垫能赢吗？</strong>
        <button type="button" className={s.quiet} onClick={() => update(defaults)}>还原</button>
      </div>
      <div className={s.gates} aria-live="polite">
        {cushions.map(({ seat, r, b }, i) => {
          const score = scores[i]
          const output = sigmoid(score)
          return <div key={seat}>
            <span><i data-seat={seat} />{seat}垫</span>
            <small>红 {r}&emsp;蓝 {b}</small>
            <span>总分 {score.toFixed(2)}</span>
            <b>输出 {output.toFixed(3)}</b>
          </div>
        })}
      </div>
      <Curve scores={scores} />
      {['红的权重', '蓝的权重', '偏置'].map((label, i) => <label key={label} className={s.dial}>
        {label}<input type="range" min="-4" max="4" step="0.5" value={parameters[i]} aria-label={label}
          onChange={event => update(parameters.map((x, j) => i === j ? event.currentTarget.valueAsNumber : x))} />
        <b>{parameters[i].toFixed(1)}</b>
      </label>)}
      <small>红垫总分 = 0.8 × {red < 0 ? '(' + red + ')' : red} {blue < 0 ? '−' : '+'} 0.2 × {Math.abs(blue)} {offset < 0 ? '−' : '+'} {Math.abs(offset)}</small>
    </Panel>
  </>
}
