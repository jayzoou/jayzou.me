import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { Camera, RotateCcw, RotateCw } from 'lucide-react'
import { lessonMode } from '../event-loop/lessonMode'
import { createCounter } from '../../../../shared/ai/counter'
import { Choices } from './Reading'
import { Portrait, Stage, StudioArt, type Name } from './StudioArt'
import styles from './Studio.module.css'

export class Cat {
  constructor(readonly name: Name, public scarf: string) {}
  pose() { return this.name + '，' + this.scarf }
}

function createScene() {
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

// Start each comparison with the same three values.
function develop(swapped: boolean, blue: boolean) {
  const camera = createScene()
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

function createDemo() {
  const orange = new Cat('阿橘', '红围巾')
  const sesame = new Cat('芝麻', '黄围巾')
  let current = orange
  const countScarf = createCounter()
  const countSwap = createCounter()
  let scarves = 0
  let swaps = 0
  function snapshot(last?: 'scarf' | 'swap') {
    return { scarf: orange.scarf, swapped: current === sesame, scarves, swaps, last }
  }
  return {
    snapshot,
    changeScarf() {
      orange.scarf = orange.scarf === '红围巾' ? '蓝围巾' : '红围巾'
      scarves = countScarf()
      return snapshot('scarf')
    },
    swap() {
      current = current === orange ? sesame : orange
      swaps = countSwap()
      return snapshot('swap')
    },
  }
}

function useDemo() {
  const [demo] = useState(createDemo)
  const [view, show] = useState(demo.snapshot)
  return { view, changeScarf: () => show(demo.changeScarf()), swap: () => show(demo.swap()) }
}

const DemoContext = createContext<ReturnType<typeof useDemo> | null>(null)

export function Studio({ children }: { children: ReactNode }) {
  const demo = useDemo()
  return <DemoContext.Provider value={demo}>{children}</DemoContext.Provider>
}

function useStudio() {
  const demo = useContext(DemoContext)
  if (!demo) throw new Error('Studio is missing')
  return demo
}

export function ScarfLab() {
  const { view, changeScarf, swap } = useStudio()
  const reading = useContext(lessonMode) === 'read'
  const { swapped, scarf, last } = view
  return <div data-knowledge-exclude="">
    <StudioArt />
    <section className={'js-box ' + styles.camera} aria-label="换围巾和换猫">
      <div className={styles.bar}>
        <span><Camera size={17} aria-hidden />左边是镜头里的猫</span>
        <span>{reading ? '初始画面' : last ? '高亮的是刚改的一行' : '点按钮，看哪行变了'}</span>
      </div>
      <Stage swapped={!reading && swapped} blue={!reading && scarf === '蓝围巾'} />
      <div role="status" className={styles.code}>
        <code data-lit={!reading && last === 'scarf'}>orange.scarf = '{reading ? '红围巾' : scarf}'</code>
        <code data-lit={!reading && last === 'swap'}>current = {!reading && swapped ? 'sesame' : 'orange'}</code>
      </div>
      <div className={styles.actions} hidden={reading}>
        <button type="button" className="js-primary" onClick={changeScarf}>给阿橘换围巾</button>
        <button type="button" onClick={swap}>换猫</button>
      </div>
    </section>
  </div>
}

export function ClickReport() {
  const { view, changeScarf, swap } = useStudio()
  return <section className={'js-box ' + styles.camera} aria-label="开头的点击次数">
    <strong>开头那两个按钮，你点了几次？</strong>
    <div className="js-path" role="status">
      <span>换围巾<b>{view.scarves} 次</b>阿橘戴{view.scarf}</span>
      <span>换猫<b>{view.swaps} 次</b>镜头里是{view.swapped ? '芝麻' : '阿橘'}</span>
    </div>
    <div className={styles.again}>
      <button type="button" onClick={changeScarf}>再换条围巾</button>
      <button type="button" onClick={swap}>再换只猫</button>
    </div>
    <small>这里和开头一起计数，刷新后从零开始。</small>
  </section>
}

const notes = [
  ['第一张', '保存字符串', 'photo = current.pose()', 'photo'],
  ['第二张', '保存对象引用', 'cat = current', 'cat.pose()'],
  ['第三张', '保存函数', 'look = () => current.pose()', 'look()'],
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
        <span><small>{title} · {description}</small><strong>{read}</strong></span>
        <RotateCw size={15} aria-hidden />
      </span>
      <span className={styles.back} aria-hidden={!back} id={'studio-code-' + index}>
        <small>{title} · 保存时</small>
        <code>{saved}</code>
        <small>现在读</small>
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
    <div className={reading ? '' : styles.static}><Prints />{children}</div>
    <section className={'js-box ' + styles.bench} hidden={reading} aria-label="翻看三张照片" data-knowledge-exclude="">
      <div className={styles.bar}><span>点照片，翻到背面看代码</span><span>{swapped && blue ? '原片' : '假如当时……'}</span></div>
      <div className={styles.proofs}>
        {photos.map((description, i) => <FlipPrint key={i} index={i} description={description} back={backs[i]}
          turn={() => setBacks(views => views.map((back, j) => i === j ? !back : back))} />)}
      </div>
      <div className={styles.conditions} ref={conditions} tabIndex={-1} role="group" aria-label="读取时的条件">
        <Choices label="镜头里" options={['阿橘', '芝麻'] as const} value={swapped ? '芝麻' : '阿橘'}
          onChange={name => swap(name === '芝麻')} />
        <Choices label="阿橘的围巾" options={['红色', '蓝色'] as const} value={blue ? '蓝色' : '红色'}
          onChange={color => change(color === '蓝色')} />
      </div>
      <div className={styles.status} role="status">
        {swapped && blue ? '把阿橘的围巾改回红色，哪张会变？' :
          swapped ? '和原片比，只有第二张变了。cat 指向阿橘，cat.pose() 读到红围巾。' :
            blue ? '和原片比，只有第三张变了。look() 读到的 current 是阿橘。' :
              '三张一样了。current 和 cat 都指向戴红围巾的阿橘。'}
      </div>
      <button type="button" className={styles.reset} disabled={swapped && blue && !backs.includes(true)}
        onClick={reset}>看回原片</button>
    </section>
  </>
}

export function Viewfinder() {
  const [camera] = useState(() => {
    const camera = createScene()
    camera.swap()
    camera.orange.scarf = '蓝围巾'
    return camera
  })
  const [shot, save] = useState({ frame: camera.photo, count: 0 })
  function shoot() {
    const frame = camera.look()
    save(previous => ({ frame, count: previous.count + 1 }))
  }
  const [live, display] = useState(camera.look)
  const reading = useContext(lessonMode) === 'read'
  return <section className={'js-box ' + styles.finder} hidden={reading} aria-label="相框和取景器" data-knowledge-exclude="">
    <div className={styles.pair}>
      <div>
        <strong>{shot.count ? '第 ' + shot.count + ' 张' : '相框'}</strong>
        <div key={shot.count} className={styles.frame} data-shot={shot.count > 0}>
          <Picture description={shot.frame} />
        </div>
        <span aria-live="polite">{shot.frame}</span>
      </div>
      <div>
        <strong>取景器</strong>
        <div className={styles.lens}><Picture description={live} /></div>
        <span role="status">{live}</span>
      </div>
    </div>
    <div className={styles.actions}>
      <button type="button" className="js-primary" onClick={shoot}>按下快门</button>
      <button type="button" onClick={() => { camera.swap(); display(camera.look()) }}>
        换{live.startsWith('芝麻') ? '阿橘' : '芝麻'}上场
      </button>
      <button type="button" onClick={() => { camera.changeScarf(); display(camera.look()) }}>换条围巾</button>
    </div>
  </section>
}
