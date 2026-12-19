import { useContext, useRef, useState, type ReactNode } from 'react'
import { Camera, RotateCcw, RotateCw } from 'lucide-react'
import { lessonMode } from '../event-loop/lessonMode'
import { Choices } from './Reading'
import { Portrait, Stage, StudioArt, type Name } from './StudioArt'
import styles from './Studio.module.css'

export class Cat {
  constructor(readonly name: Name, public scarf: string) {}
  pose() { return this.name + '，' + this.scarf }
}

function shoot() {
  const orange = new Cat('阿橘', '红围巾')
  const sesame = new Cat('芝麻', '黄围巾')
  let current = orange

  const photo = current.pose()
  const cat = current
  const look = () => current.pose()

  return {
    photo, look,
    swap() { current = current === orange ? sesame : orange },
    changeScarf() {
      const usual = current === orange ? '红围巾' : '黄围巾'
      current.scarf = current.scarf === usual ? '蓝围巾' : usual
    },
    develop: () => [photo, cat.pose(), look()],
    orange,
  }
}

// Recreate the same shutter release for every variation, without altering the original.
function develop(swapped: boolean, blue: boolean) {
  const camera = shoot()
  if (swapped) camera.swap()
  if (blue) camera.orange.scarf = '蓝围巾'
  return camera.develop()
}

function Picture({ description }: { description: string }) {
  const [name, scarf] = description.split('，')
  return <Portrait name={name === '芝麻' ? '芝麻' : '阿橘'} blue={scarf === '蓝围巾'} />
}

function Prints() {
  return <div className={styles.roll} aria-label="三张照片" role="group">
    {develop(true, true).map((description, index) => {
      const [name, scarf] = description.split('，')
      return <div key={index} className={styles.print}>
        <Picture description={description} />
        <strong>{index + 1} · {name}</strong>
        <small>{scarf}</small>
      </div>
    })}
  </div>
}

const steps = [
  ['镜头对准了阿橘。芝麻在旁边等。', '按下快门'],
  ['咔嚓。答应过阿橘，只拍一张。', '让芝麻坐上凳子'],
  ['阿橘已经跳到镜头外，正用爪子扯红围巾。', '给阿橘换蓝围巾'],
  ['镜头外，阿橘换了蓝围巾。镜头里，芝麻还戴着黄围巾。', '拿照片'],
]

export function CameraLab() {
  const [step, setStep] = useState(0)
  const action = useRef<HTMLButtonElement>(null)
  const done = step === steps.length
  const reading = useContext(lessonMode) === 'read'
  return <div data-knowledge-exclude="">
    <StudioArt />
    <section className={'js-box ' + styles.camera} hidden={reading} aria-label="给阿橘拍照" data-step={step}>
      <div className={styles.bar}>
        <span><Camera size={17} aria-hidden />阿橘照相馆</span>
        <span>{done ? '原片' : '镜头里 / 镜头外'}</span>
      </div>
      {done ? <Prints /> : <Stage swapped={step >= 2} blue={step >= 3} />}
      <div className={styles.status} role="status">{done ? '咦，怎么有三张？' : steps[step][0]}</div>
      <div className={styles.actions}>
        <button type="button" ref={action} className={done ? styles.reset : 'js-primary'}
          onClick={() => setStep(done ? 0 : step + 1)}>
          {done ? <><RotateCcw size={15} aria-hidden />再拍一次</> : steps[step][1]}
        </button>
        {!done && step > 0 && <button type="button" className={styles.reset}
          onClick={() => { setStep(0); action.current?.focus({ preventScroll: true }) }}>重来</button>}
      </div>
    </section>
  </div>
}

export function ContactSheet() {
  const reading = useContext(lessonMode) === 'read'
  return <div className={reading ? '' : styles.static} data-knowledge-exclude=""><Prints /></div>
}

const notes = [
  ['第一张', '已经知道答案', 'photo = current.pose()', 'photo'],
  ['第二张', '已经知道要问谁', 'cat = current', 'cat.pose()'],
  ['第三张', '只记得去哪里问', 'look = () => current.pose()', 'look()'],
]

function FlipPrint({ index, description, back, turn }: {
  index: number; description: string; back: boolean; turn: () => void
}) {
  const [title, note, saved, read] = notes[index]
  return <button type="button" className={styles.flip} aria-pressed={back}
    aria-label={title + '，' + description + '，' + note + (back ? '，翻回正面' : '，翻看代码')}
    aria-describedby={back ? 'studio-code-' + index : undefined} onClick={turn}>
    <span className={styles.paper}>
      <span className={styles.front} aria-hidden={back}>
        <Picture description={description} />
        <span><small>{title} · {description}</small><strong>{note}</strong></span>
        <RotateCw size={15} aria-hidden />
      </span>
      <span className={styles.back} aria-hidden={!back} id={'studio-code-' + index}>
        <small>{title} · 按快门时</small>
        <code>{saved}</code>
        <small>出片时</small>
        <code>{read} → {description}</code>
        <RotateCcw size={15} aria-hidden />
      </span>
    </span>
  </button>
}

export function PhotoLab({ children }: { children: ReactNode }) {
  const [swapped, swap] = useState(true)
  const [blue, change] = useState(true)
  const reading = useContext(lessonMode) === 'read'
  const [backs, setBacks] = useState(() => notes.map(() => false))
  const conditions = useRef<HTMLDivElement>(null)
  const photos = develop(swapped, blue)
  function reset() {
    swap(true)
    change(true)
    setBacks(notes.map(() => false))
    conditions.current?.focus({ preventScroll: true })
  }
  return <>
    <div className={reading ? '' : styles.static}>{children}</div>
    <section className={'js-box ' + styles.bench} hidden={reading} aria-label="翻看三张照片" data-knowledge-exclude="">
      <div className={styles.bar}><span>点照片，翻到背面看代码</span><span>{swapped && blue ? '原片' : '假如当时……'}</span></div>
      <div className={styles.proofs}>
        {photos.map((description, i) => <FlipPrint key={i} index={i} description={description} back={backs[i]}
          turn={() => setBacks(views => views.map((back, j) => i === j ? !back : back))} />)}
      </div>
      <div className={styles.conditions} ref={conditions} tabIndex={-1} role="group" aria-label="出片时的情景">
        <Choices label="凳子上" options={['阿橘', '芝麻'] as const} value={swapped ? '芝麻' : '阿橘'}
          onChange={name => swap(name === '芝麻')} />
        <Choices label="阿橘的围巾" options={['红色', '蓝色'] as const} value={blue ? '蓝色' : '红色'}
          onChange={color => change(color === '蓝色')} />
      </div>
      <div className={styles.status} role="status">
        {swapped && blue ? '假如阿橘没换围巾，哪张照片会变？' :
          swapped ? '和原片比，只有第二张变了。cat 认准了阿橘，出片时才看它穿什么。' :
            blue ? '和原片比，只有第三张变了。出片时看凳子，current 还是阿橘。' :
              '三张一样了。凳子上始终是阿橘，围巾也一直是红的。'}
      </div>
      <button type="button" className={styles.reset} disabled={swapped && blue && !backs.includes(true)}
        onClick={reset}>看回原片</button>
    </section>
  </>
}

export function Viewfinder() {
  const [camera] = useState(() => {
    const camera = shoot()
    camera.swap()
    camera.orange.scarf = '蓝围巾'
    return camera
  })
  const [live, display] = useState(camera.look)
  const reading = useContext(lessonMode) === 'read'
  return <section className={'js-box ' + styles.finder} hidden={reading} aria-label="相框和取景器" data-knowledge-exclude="">
    <div className={styles.pair}>
      <div>
        <strong>相框</strong>
        <div className={styles.frame}><Picture description={camera.photo} /></div>
        <span>{camera.photo}</span>
      </div>
      <div>
        <strong>取景器</strong>
        <div className={styles.lens}><Picture description={live} /></div>
        <span role="status">{live}</span>
      </div>
    </div>
    <div className={styles.actions}>
      <button type="button" className="js-primary" onClick={() => { camera.swap(); display(camera.look()) }}>
        换{live.startsWith('芝麻') ? '阿橘' : '芝麻'}上场
      </button>
      <button type="button" onClick={() => { camera.changeScarf(); display(camera.look()) }}>换条围巾</button>
    </div>
  </section>
}
