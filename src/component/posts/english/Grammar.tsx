import { Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import ContentReveal from '../../ContentReveal'
import Button from '../../ui/Button'
import { lessonMode } from '../event-loop/lessonMode'
import Sentence, { type Caption } from './Sentence'
import s from './Grammar.module.css'

function Aju() {
  return (
    <svg className={s.cat} viewBox="0 0 146 94" aria-hidden="true" fill="none" stroke="var(--line)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2">
      <path d="M9 78Q62 80 137 78" stroke="var(--edge)" strokeWidth="2"/>
      <path d="M31 50Q30 31 35 10Q37 6 42 10L61 23Q74 20 86 23L104 9Q109 5 110 12Q115 31 114 48C125 84 22 86 31 50Z" fill="var(--cat)"/>
      <path d="M38 31L40 17L52 27M94 27L105 17L107 30" stroke="none" fill="var(--line)" opacity=".4"/>
      <path d="M62 24L65 31M73 23L73 33M84 24L81 31" stroke="var(--line)" opacity=".55" strokeWidth="3.6"/>
      <path d="M49 48Q54 53 60 48M85 48Q91 53 96 48" strokeWidth="2.8"/>
      <path d="M70 53L76 53L73 56Z" fill="var(--line)"/>
      <path d="M21 47L39 51M21 57L39 56M109 52L128 48M109 56L128 57"/>
      <path d="M34 78Q33 65 45 65Q56 65 54 77Q45 81 34 78ZM92 78Q90 65 102 65Q114 65 113 78Q104 81 92 78Z" fill="var(--cat)"/>
      <g transform="rotate(7 74 63)">
        <path d="M45 65Q64 40 97 63L112 55L110 73L97 66Q63 85 45 65Z" fill="var(--fish)"/>
        <path d="M61 56Q69 65 61 74M84 62L80 66L85 68" strokeWidth="1.7"/>
        <circle cx="54" cy="64" r="2" fill="var(--line)" stroke="none"/>
      </g>
      <path d="M68 57Q70 61 73 56Q76 61 79 57" strokeWidth="2.7"/>
    </svg>
  )
}

function Choices({ label, items, value, select }: {
  label: string; items: string[]; value: number; select: (next: number) => void
}) {
  return <div className={s.choices} role="group" aria-label={label}>
    {items.map((item, i) => <button key={item} type="button" aria-pressed={value === i}
      onClick={() => select(i)}>{item}</button>)}
  </div>
}

function Example({ label, children }: { label: string; children: ReactNode }) {
  return <section className={s.example} aria-label={label} hidden={useContext(lessonMode) === 'read'} data-knowledge-exclude="">
    {children}
  </section>
}

// Leave the same reading time between lines, even on the three-clause card.
function timeInk(figure: HTMLElement) {
  const marks = figure.querySelectorAll<HTMLElement>('blockquote :is(em, strong)')
  let index = 0
  let lag = 0
  figure.querySelectorAll<HTMLParagraphElement>('figcaption p').forEach((line, row) => {
    const start = row * 3.5
    line.style.setProperty('--lag', start + 's')
    line.querySelectorAll<HTMLElement>('em, strong').forEach((word, i, words) => {
      lag = start + i / Math.max(1, words.length - 1)
      word.style.setProperty('--lag', lag + 's')
      marks[index++]?.style.setProperty('--lag', lag + 's')
    })
  })
  figure.style.setProperty('--last-ink', lag + 's')
}

export function Ink({ title, children, note }: { title: string; children: ReactNode; note: ReactNode }) {
  const card = useRef<HTMLElement>(null)
  const midpoint = useRef<HTMLSpanElement>(null)
  const replay = useRef<HTMLButtonElement>(null)
  const mode = useContext(lessonMode)

  useEffect(() => {
    const figure = card.current
    const center = midpoint.current
    const button = replay.current
    if (!figure || !center || !button || mode === 'read' || !('IntersectionObserver' in window)) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let observer: IntersectionObserver | undefined
    const stopObserving = () => {
      observer?.disconnect()
      observer = undefined
      window.removeEventListener('resize', observe)
    }
    const play = () => {
      if (motion.matches) return
      if (figure.dataset.ink === 'drawing') {
        // Rewind in place, including the pseudo-element strokes. Keep focus on the button.
        for (const animation of figure.getAnimations({ subtree: true })) {
          if (animation instanceof CSSAnimation) {
            animation.currentTime = 0
            animation.play()
          }
        }
        return
      }
      stopObserving()
      timeInk(figure)
      figure.dataset.ink = 'drawing'
    }
    let turns = 0
    const replayCard = () => {
      // Add a turn so another click continues clockwise without snapping back.
      button.style.setProperty('--replay-angle', `${++turns}turn`)
      play()
    }
    // Observe the card's midpoint, so wrapping and card height don't affect the trigger.
    const observe = () => {
      observer?.disconnect()
      const inset = Math.round(window.innerHeight * .45)
      observer = new IntersectionObserver(([entry], source) => {
        if (source === observer && entry.isIntersecting) play()
      }, { rootMargin: `-${inset}px 0px` })
      observer.observe(center)
    }
    const syncMotion = () => {
      stopObserving()
      if (motion.matches) {
        delete figure.dataset.ink
        return
      }
      figure.dataset.ink = 'waiting'
      observe()
      window.addEventListener('resize', observe)
    }
    syncMotion()
    motion.addEventListener('change', syncMotion)
    button.addEventListener('click', replayCard)
    return () => {
      stopObserving()
      motion.removeEventListener('change', syncMotion)
      button.removeEventListener('click', replayCard)
      delete figure.dataset.ink
    }
  }, [mode])

  return <figure ref={card} aria-label={title} className={s.ink}>
    <span className={s.midpoint} ref={midpoint} aria-hidden="true" />
    <div className={s.inkTitle}>
      {title}<Aju />
      {mode !== 'read' && <Button ref={replay} className={s.inkReplay} aria-label={'重播' + title} data-knowledge-exclude="">
        <RefreshCw size={16} aria-hidden />
      </Button>}
    </div>
    <blockquote lang="en">{children}</blockquote>
    <figcaption>{note}</figcaption>
  </figure>
}

type Part = string | ReactElement | false

// Keep natural spaces for copying and reading aloud, even across line breaks.
function spaced(parts: Part[]) {
  return parts.filter(Boolean).map((part, i) => <Fragment key={i}>
    {i > 0 && ' '}{typeof part === 'string' ? <span className={s.plain}>{part}</span> : part}
  </Fragment>)
}

function together(...parts: Part[]) {
  return <span className={s.together}>{spaced(parts)}</span>
}

function phrases(...parts: Part[]) {
  return <div className={s.phrases}>{spaced(parts)}</div>
}

function Result({ children, note, detail, slots }: { children: ReactNode; note: Caption; detail?: ReactNode; slots?: boolean }) {
  return <div aria-live="polite" aria-atomic="true">
    <Sentence note={note} slots={slots} detail={detail}>{children}</Sentence>
  </div>
}

function Action({ children, onClick, primary = false }: { children: string; onClick: () => void; primary?: boolean }) {
  const label = useRef<HTMLSpanElement>(null)
  const last = useRef(children)
  useLayoutEffect(() => {
    const box = label.current
    const previous = last.current
    last.current = children
    if (!box || previous === children || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const [current, outgoing] = box.children
    outgoing.setAttribute('data-text', previous)
    const width = (node: Element) => node.getBoundingClientRect().width + 'px'
    const timing = { easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'backwards' } as const
    const resize = box.animate([{ width: width(outgoing) }, { width: width(current) }], { ...timing, duration: 760 })
    const fade = outgoing.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-.18em)' }], { ...timing, duration: 450 })
    const enter = current.animate([{ opacity: 0, transform: 'translateY(.2em)' }, { opacity: 1, transform: 'none' }],
      { ...timing, duration: 730, delay: 210 })
    fade.onfinish = () => outgoing.removeAttribute('data-text')
    return () => {
      for (const animation of [resize, fade, enter]) animation.cancel()
      outgoing.removeAttribute('data-text')
    }
  }, [children])
  return <button type="button" className={primary ? s.primary : undefined} onClick={onClick}>
    <span ref={label} className={s.actionLabel}><span>{children}</span><span aria-hidden="true" /></span>
    {primary && <span aria-hidden="true"> ↻</span>}
  </button>
}

type StepsProps = {
  steps: { sentence: ReactNode; note: Caption; action: string }[]
  primary?: boolean
}

function Steps(props: StepsProps) {
  const [step, setStep] = useState(0)
  return <StepView {...props} step={step} setStep={setStep} />
}

function StepView({ steps, primary = false, step, setStep }: StepsProps & { step: number; setStep: (step: number) => void }) {
  const { sentence, note, action } = steps[step]
  return <>
    <Result note={note}>{sentence}</Result>
    {primary && <div className={s.hint} inert={step !== 0} data-knowledge-exclude="">
      <div>
        <details className={s.translation}>
          <summary>看看中文</summary>
          我知道，现在睡在沙发上的那只猫，趁我出门的时候吃了我的鱼。
        </details>
      </div>
    </div>}
    <div className={s.actions} data-knowledge-exclude="">
      <Action primary={primary} onClick={() => setStep((step + 1) % steps.length)}>{action}</Action>
      <div className={s.undo} inert={step === 0}>
        <div><button type="button" onClick={() => setStep(step - 1)}>退一步</button></div>
      </div>
    </div>
  </>
}

function fishSentence(stage: 'opening' | 'story' | 'core') {
  const full = stage !== 'core'
  const marked = stage !== 'opening'
  return phrases(together('I know', 'that', 'the cat'),
    full && (marked ? <span>sleeping on the sofa</span> : 'sleeping on the sofa'),
    together(marked ? <b>ate</b> : 'ate', <span className={s.plain}>my fish{!full && <span className={s.period}>.</span>}</span>),
    full && (marked ? <span>while I was out.</span> : 'while I was out.'))
}

const opening = fishSentence('opening')
const story = fishSentence('story')
const core = fishSentence('core')
const start = phrases('I know', <b>this.</b>)

function Rebuild() {
  const [step, move] = useState(0)
  const [attempt, tryWord] = useState<'that' | 'sleeping' | null>(null)
  function go(next: number) {
    tryWord(null)
    move(next)
  }
  const choose = phrases('I know',
    <button type="button" aria-label="第一个 that" aria-pressed={attempt === 'that'} onClick={() => tryWord('that')}>that</button>, 'the cat',
    <button type="button" aria-label="第二个 that" onClick={() => go(3)}>that</button>, 'is', 'sleeping', 'on the sofa', 'ate', 'my fish.')
  const attach = phrases('I know', 'that', 'the cat', <button type="button" aria-pressed={attempt === 'sleeping'}
    onClick={() => tryWord('sleeping')}>sleeping</button>, 'on the sofa', <button type="button"
    onClick={() => go(4)}>ate</button>, 'my fish.')
  const steps = [
    { sentence: start, note: <>知道的是哪件事？想想 <strong>this</strong> 可以换成哪句话。</>, action: '展开 this' },
    { sentence: core, note: '家里有三只猫。「在沙发上睡觉」这段话，接在哪个词后面好呢？', action: '认出哪只猫' },
    { sentence: choose, note: attempt === 'that'
      ? <>这个 <em>that</em> 引出我知道的事。它自己可以省。再找找，哪一个 that 说的是那只猫？</>
      : '哪一个 that 能带着 is 一起收起来？点点句子里的 that。', action: '' },
    { sentence: attach, note: attempt === 'sleeping'
      ? '我回来以后才看到它在睡觉。监控拍到我出门时，它对鱼做了什么？'
      : '还剩 while I was out。我出门那会儿，阿橘在睡觉，还是在吃鱼？点一下那个动作。', action: '' },
    { sentence: story, note: <><em>while I was out</em> 跟着 <strong>ate</strong>。阿橘趁我出门吃了鱼，现在正睡在沙发上呢。</>, action: '再搭一次' },
  ]
  const { sentence, note, action } = steps[step]
  return <section className={s.replay} aria-label="搭回开头的长句" hidden={useContext(lessonMode) === 'read'} data-knowledge-exclude="">
    <Result note={note}>{sentence}</Result>
    <div className={s.actions} data-knowledge-exclude="">
      {action && <Action primary onClick={() => go((step + 1) % steps.length)}>{action}</Action>}
      {step > 0 && <button type="button" onClick={() => go(step - 1)}>退一步</button>}
    </div>
  </section>
}

export function FishStory({ replay = false }: { replay?: boolean }) {
  const reading = useContext(lessonMode) === 'read'
  if (replay) return <Rebuild />
  return <div className={s.hero}>
    <Aju />
    {reading && <Sentence>{opening}</Sentence>}
    <div hidden={reading}>
      <Steps primary steps={[
        { sentence: opening, note: 'sleeping 是睡觉，ate 是吃了。这句话在告阿橘什么状？', action: '收起两个细节' },
        { sentence: core, note: <>接上 <strong>ate</strong>，就读出了「猫吃了我的鱼」。把这件事换成 this 试试。</>, action: '再缩成三个词' },
        { sentence: start, note: <>我知道这件事。刚刚那么长一串，都放进了 <strong>this</strong> 里。</>, action: '看看收起了什么' },
        { sentence: story, note: <><em>sleeping on the sofa</em> 帮你认出那只猫。<em>while I was out</em> 跟着 <strong>ate</strong>，它趁我出门吃了鱼。</>, action: '自己再读一遍' },
      ]} />
    </div>
  </div>
}

export function Pause() {
  return <Example label="少一个 is">
    <Steps steps={[
      { sentence: phrases('The cat', <b>is</b>, 'sleeping on the sofa.'),
        note: <>有了 <strong>is</strong>，就知道猫正在沙发上睡觉。话说完了。</>, action: '拿掉 is' },
      { sentence: phrases('The cat', <span>sleeping on the sofa</span>, '…'),
        note: <>睡在沙发上的那只猫啊…… <em>sleeping on the sofa</em> 只告诉你是哪只猫。它怎么了？</>, action: '接上 ate my fish' },
      { sentence: phrases('The cat', <span>sleeping on the sofa</span>, <b>ate</b>, 'my fish.'),
        note: <><em>sleeping</em> 帮你挑出那只猫。<strong>ate</strong> 才接上了 The cat，告诉你它干了什么。</>, action: '换回睡觉那句' },
    ]} />
  </Example>
}

export function Restore() {
  const [cat, setCat] = useState(false)
  const [time, setTime] = useState(false)
  const note = cat
    ? time ? <><em>sleeping on the sofa</em> 说的是哪只猫，<em>while I was out</em> 说的是它什么时候吃的。</> : <><em>sleeping on the sofa</em> 让室友直奔沙发。什么时候吃的，这句还没说。</>
    : time ? <><em>while I was out</em> 说的是我出门的时候。室友还在等，三只猫里到底是哪只？</> : '先让室友认出猫，再告诉他猫是什么时候吃的。'
  return <Example label="把细节加回来">
    <Result note={note}>
      {phrases('The cat', cat && <span>sleeping on the sofa</span>, <b>ate</b>, 'my fish' + (time ? '' : '.'), time && <span>while I was out.</span>)}
    </Result>
    <div className={s.actions}>
      <button type="button" aria-pressed={cat} onClick={() => setCat(!cat)}>sleeping on the sofa</button>
      <button type="button" aria-pressed={time} onClick={() => setTime(!time)}>while I was out</button>
    </div>
  </Example>
}

export function Reply({ label }: { label: string }) {
  return <div className={s.reply}>
    <label>{label}
      <textarea hidden={useContext(lessonMode) === 'read'} rows={2} autoComplete="off" spellCheck={false}
        placeholder="随手写写，内容不会发送" />
    </label>
  </div>
}

const patterns = [
  { verb: 'sleeps', prompt: '说到这里，可以停下来了吗？', rest: [], hint: '猫睡觉。谁在做什么，已经说清楚了。' },
  { verb: 'is', prompt: '猫怎么了？', rest: [['hungry', '什么状态 · 表语']], hint: <>猫饿了。<em>hungry</em> 说的还是猫，<strong>is</strong> 把它们连起来。</> },
  { verb: 'ate', prompt: '说「猫吃过了」可以停在这里。可我要告状，还得说清楚它吃了什么。', rest: [['my fish', '吃什么 · 宾语']], hint: <>猫吃了什么？<em>my fish</em> 回答了这个问题，作宾语。</> },
  { verb: 'gives', prompt: '猫给了……你还在等我说什么？', rest: [['me', '给谁 · 间接宾语'], ['a gift', '给什么 · 直接宾语']], hint: <>猫送我一份礼物。<em>me</em> 是收礼的人，<em>a gift</em> 是收到的东西。</> },
  { verb: 'makes', prompt: '猫让……这回你在等什么？', rest: [['me', '让谁 · 宾语'], ['happy', '变怎样 · 宾语补足语']], hint: <>猫让我开心。<em>happy</em> 说的是谁？把后半句拆出来看看，I am happy.</> },
]

export function Skeleton() {
  const [index, select] = useState(0)
  const [filled, fill] = useState(false)
  const { verb, rest, prompt, hint } = patterns[index]
  return <Example label="五种句型">
    <Choices label="换一个动词" items={patterns.map(item => item.verb)} value={index} select={n => { select(n); fill(false) }} />
    <Result slots note={filled ? hint : prompt}>
      {[['The cat', '谁 · 主语'], [verb, index === 1 ? '连接 · 系动词' : '做什么 · 动词'], ...(filled ? rest : [])].map(([word, role]) =>
        <div key={word}>
          <div lang="en">{word}</div>
          <small>{role.split(' · ').slice(0, filled ? 2 : 1).map(part => <span key={part}>{part}</span>)}</small>
        </div>)}
      {!filled && rest.length > 0 && <span aria-hidden="true">…</span>}
    </Result>
    <Action onClick={() => fill(!filled)}>{filled ? '再想想' : rest.length ? '把话说完' : '说完了吗？'}</Action>
  </Example>
}

const modifiers = {
  hunger: <>前一个 <em>very</em> 说它有多饿，修饰 <strong>hungry</strong>。再看看 <strong>hungry</strong> 说的是谁。</>,
  hungry: <>饿的是猫。<em>hungry</em> 修饰 <strong>cat</strong>，合起来说的还是一只猫。</>,
  speed: <>后一个 <em>very</em> 说吃得有多慢，修饰 <strong>slowly</strong>。再看看 <strong>slowly</strong> 说的是哪个动作。</>,
  slowly: <>怎么吃？慢慢吃。<em>slowly</em> 修饰 <strong>ate</strong>。</>,
}

export function Grow() {
  const [focus, set] = useState<keyof typeof modifiers>('hunger')
  const [view, show] = useState<'full' | 'core' | 'sofa' | 'it'>('full')
  const notes = {
    full: modifiers[focus],
    core: '拿掉很饿和很慢，还能读出谁吃了什么。',
    sofa: <>换一条线索。沙发上那只猫，一直到 <em>sofa</em> 才说完。用 it 能换掉多长一段？</>,
    it: <><strong>It</strong> 指的就是 the cat on the sofa。吃鱼的地方，这句可没说。</>,
  }
  const word = (id: keyof typeof modifiers, label: string, target?: keyof typeof modifiers) =>
    <button type="button" aria-pressed={focus === id} aria-label={label}
      data-lit={target && focus === target} onClick={() => set(id)}>
      {target ? id : 'very'}
    </button>
  const lines = {
    full: phrases(together('The', word('hunger', '前一个 very'), word('hungry', 'hungry', 'hunger'), <b data-lit={focus === 'hungry'}>cat</b>),
      together(<b data-lit={focus === 'slowly'}>ate</b>, 'my fish'),
      <span className={s.plain}>{word('speed', '后一个 very')} {word('slowly', 'slowly', 'speed')}.</span>),
    core: phrases('The cat', <b>ate</b>, 'my fish.'),
    sofa: phrases(<span>The cat on the sofa</span>, 'ate', 'my fish.'),
    it: phrases(<b>It</b>, 'ate', 'my fish.'),
  }
  const sofa = view === 'sofa' || view === 'it'
  return <Example label="修饰关系">
    <Result note={notes[view]}>{lines[view]}</Result>
    <div className={s.actions}>
      {sofa ? <Action onClick={() => show(view === 'it' ? 'sofa' : 'it')}>{view === 'it' ? '展开 it' : '换成 it'}</Action>
        : <Action onClick={() => show(view === 'full' ? 'core' : 'full')}>{view === 'full' ? '只看主干' : '放回细节'}</Action>}
      <Action onClick={() => show(sofa ? 'full' : 'sofa')}>{sofa ? '回到饿猫那句' : '换成沙发上的猫'}</Action>
    </div>
  </Example>
}

export function ReadAlong() {
  return <Example label="顺着英语读">
    <Steps steps={[
      { sentence: phrases('I found the', <b>cat</b>), note: <>读到 <strong>cat</strong>，我找到那只猫了。哪只？</>, action: '接着读' },
      { sentence: phrases('I found the', <b>cat</b>, <span>that ate the</span>, <span>fish</span>), note: <>就是吃了那条鱼的那只。读到 <em>fish</em>，还得问一句，哪条鱼？</>, action: '再读一段' },
      { sentence: phrases('I found the', 'cat', 'that ate the', <b>fish</b>, <span>that I bought yesterday.</span>),
        note: <><em>that I bought yesterday</em> 跟着 <strong>fish</strong>，说的是我昨天买的那条鱼。吃鱼是哪天还不知道。</>, action: '连起来说' },
      { sentence: phrases('I found the', 'cat', 'that ate the', 'fish', 'that I bought yesterday.'),
        note: '猫找到了。就是它吃了那条鱼。哪条？我昨天买的那条。', action: '再顺着读一次' },
    ]} />
  </Example>
}

export function Only() {
  const [first, set] = useState(true)
  return <Example label="移动 only">
    <Result note={first ? <><strong>Only</strong> 在 Aju 前面，吃鱼的只有阿橘。那几只虾呢？你能看出来吗？</> : <><strong>only</strong> 在 the fish 前面。阿橘只吃了鱼，旁边的虾它没动。</>}>
      {phrases(first && <b data-move="">Only</b>, 'Aju ate', !first && <b data-move="">only</b>, 'the fish.')}
    </Result>
    <Action onClick={() => set(!first)}>{first ? '把 only 移到 the fish 前面' : '把 only 移到 Aju 前面'}</Action>
  </Example>
}

const clauses = [
  {
    label: '知道什么', base: 'I know', short: 'this', full: 'that the cat ate my fish',
    prompt: <><strong>this</strong> 指哪件事？把监控拍到的事放在这里。</>, note: <>从 <strong>that</strong> 到 <strong>fish</strong>，一整件事作 know 的宾语。</>,
    first: 'I know this.', second: 'The cat ate my fish.', hint: '用 that 引出第二句，替换第一句里的 this。',
  },
  {
    label: '哪只猫', base: 'I know the', short: 'hungry', full: 'that ate my fish', noun: 'cat',
    prompt: <><strong>hungry</strong> 只能说这只猫饿了。换成吃了我的鱼的那只呢？</>, note: <>原来用 hungry 认猫，现在用 <strong>that ate my fish</strong> 作定语。</>,
    first: 'I know the cat.', second: 'The cat ate my fish.', hint: '两句说的是同一只猫。第二个 The cat 换成 that，接在第一个 cat 后面。',
  },
  {
    label: '为何点外卖', base: 'I ordered takeout', short: 'for that reason', full: 'because the cat ate my fish',
    prompt: '我为此点了外卖。究竟是什么原因？', note: <><strong>because</strong> 引出原因，说明我为什么点外卖，作状语。</>,
    first: 'I ordered takeout.', second: 'The cat ate my fish.', hint: '第二件事是第一件事的原因，用 because 接起来。',
  },
  {
    label: '什么时候吃', base: 'The cat ate my fish', short: 'then', full: 'while I was out',
    prompt: <><strong>then</strong> 指那时。用我出门那段时间来说明呢？</>, note: <><strong>while</strong> 引出时间，说明猫什么时候吃的，也作状语。</>,
    first: 'The cat ate my fish.', second: 'I was out.', hint: '我出门的那段时间，猫吃了鱼。用 while 把时间交代清楚。',
  },
]

export function Embed() {
  const [i, set] = useState(0)
  const [mode, show] = useState<'short' | 'full' | 'split'>('short')
  const { base, short, full, noun, prompt, note, first, second, hint } = clauses[i]
  const expanded = mode === 'full'
  const sentence = noun && !expanded
    ? phrases(base, <b>{short}</b>, noun + '.')
    : phrases(base, noun ?? false, <b>{expanded ? full : short}.</b>)
  return <Example label="三种从句">
    <Choices label="要补哪种信息" items={clauses.map(item => item.label)} value={i} select={n => { set(n); show('short') }} />
    <Result note={mode === 'split' ? hint : expanded ? note : prompt}>
      {mode === 'split' ? phrases(first, <span>{second}</span>) : sentence}
    </Result>
    <div className={s.actions}>
      {mode !== 'split' && <Action onClick={() => show(expanded ? 'short' : 'full')}>{expanded ? '换回几个词' : '用一句话回答'}</Action>}
      {mode !== 'short' && <Action onClick={() => show(expanded ? 'split' : 'full')}>{expanded ? '看看怎么接起来的' : '重新接起来'}</Action>}
    </div>
  </Example>
}

const questions = [
  {
    label: '告诉你一件事', original: phrases('The cat', <b>ate</b>, 'my fish.'),
    joined: phrases('I know', <span>that</span>, 'the cat', <b>ate</b>, 'my fish.'),
    note: <>我知道这件事。用 <em>that</em> 接上去，原来那句话的顺序一点也没动。</>,
  },
  {
    label: '到底吃没吃', original: phrases(<b>Did</b>, 'the cat', <b>eat</b>, 'my fish?'),
    joined: phrases('I wonder', <span>whether</span>, 'the cat', <b>ate</b>, 'my fish.'),
    note: <>吃了，还是没吃？用 <em>whether</em> 接起来。原来的 did 和 eat 变回了 <strong>ate</strong>。</>,
  },
  {
    label: '藏在哪儿', original: phrases(<span>Where</span>, <b>did</b>, 'the cat', <b>hide</b>, 'my fish?'),
    joined: phrases('I wonder', <span>where</span>, 'the cat', <b>hid</b>, 'my fish.'),
    note: <><em>where</em> 留在前面，后面先说猫，再说它做了什么。did 和 hide 变回了 <strong>hid</strong>。</>,
  },
]

export function Question() {
  const [i, select] = useState(1)
  const [joined, join] = useState(false)
  const item = questions[i]
  return <Example label="把话放进句子">
    <Choices label="想说什么" items={questions.map(q => q.label)} value={i} select={n => { select(n); join(false) }} />
    <Result note={joined ? item.note : i === 0 ? '监控拍到了。把这件事接在 I know 后面。' : '我还在琢磨。把这个问题接在 I wonder 后面。'}>
      {joined ? item.joined : item.original}
    </Result>
    <Action onClick={() => join(!joined)}>{joined ? '拿出来' : '放进去'}</Action>
  </Example>
}

export function MoveClause() {
  const [i, select] = useState(0)
  const positions = [
    ['I know', <>我知道猫吃了什么。知道什么？<strong>what the cat ate</strong> 整块作宾语。</>],
    ['', <>猫吃的东西吓了我一跳。什么吓了我？<strong>What the cat ate</strong> 整块作主语。</>],
    ['The question is', <>问题是猫吃了什么。<strong>what the cat ate</strong> 跟在 is 后面，说清问题是什么，作表语。</>],
  ] as const
  const [before, note] = positions[i]
  return <Example label="换个位置">
    <Result note={note}>{before ? phrases(before, <b>what the cat ate.</b>) : phrases(<b>What the cat ate</b>, 'surprised me.')}</Result>
    <Choices label="把这一块放在哪儿" items={['放在 know 后', '搬到句首', '放在 is 后']} value={i} select={select} />
  </Example>
}

export function Relative() {
  const [i, select] = useState(0)
  const [step, setStep] = useState(0)
  return <Example label="两句话里的猫和鱼">
    <Choices label="说的是谁" items={['吃鱼的猫', '我买的鱼']} value={i} select={n => { select(n); setStep(0) }} />
    <StepView step={step} setStep={setStep} steps={i === 0 ? [
      { sentence: phrases('I found', 'the cat.', 'The cat', 'ate my fish.'), note: '我找到了那只猫。哪只？第二句话里就有它。', action: '找出同一只猫' },
      { sentence: phrases('I found', <span>the cat.</span>, <b>The cat</b>, 'ate my fish.'), note: <>第二句是谁吃鱼？把作主语的 <strong>The cat</strong> 换成 that。</>, action: '合成一句' },
      { sentence: phrases('I found', <span>the cat</span>, <b>that</b>, 'ate my fish.'), note: <><strong>that</strong> 替猫作 ate 的主语。在这里直接去掉它，吃鱼的主语就没了。</>, action: '拆成两句' },
    ] : [
      { sentence: phrases('The fish', 'was expensive.', 'I bought', 'the fish', 'yesterday.'), note: '这条鱼可贵了。哪条？我昨天买的那条。', action: '找出同一条鱼' },
      { sentence: phrases(<span>The fish</span>, 'was expensive.', 'I bought', <b>the fish</b>, 'yesterday.'), note: <>我买了什么？把 bought 后面的 <strong>the fish</strong> 换成 that，提到 I 前面。</>, action: '合成一句' },
      { sentence: phrases(<span>The fish</span>, <b>that</b>, 'I bought yesterday', 'was expensive.'), note: <>先读 <em>The fish</em> was expensive. 中间那一段帮你认出是哪条鱼。试试只拿掉 <strong>that</strong>。</>, action: '省掉 that' },
      { sentence: phrases(<span>The fish</span>, <b>I bought yesterday</b>, 'was expensive.'), note: <>买鱼的 <strong>I</strong> 还在。往 <strong>bought</strong> 后面放回那条鱼，正好是 I bought the fish yesterday.</>, action: '拆成两句' },
    ]} />
  </Example>
}

export function When() {
  const [i, select] = useState(0)
  const openings = [
    ['I know', <>我知道它什么时候睡着的。把后半句换成 this，得到 <strong>I know</strong> this. 名词性从句作宾语。</>],
    ['I remember the moment', <>我记得它睡着的那一刻。哪个 <strong>moment</strong>？关系从句跟在它后面。</>],
    ['I was washing the dishes', <><em>when Aju fell asleep</em> 说的是我什么时候在洗碗。换成 then，照样交代时间。这是状语从句。</>],
  ] as const
  const [before, note] = openings[i]
  return <Example label="同一个 when">
    <Result note={note}>{phrases(<b>{before}</b>, <span>when Aju fell asleep.</span>)}</Result>
    <Choices label="换个开头" items={['我知道', '我记得那一刻', '我正在洗碗']} value={i} select={select} />
  </Example>
}

export function That() {
  const [noun, move] = useState(false)
  const [hidden, hide] = useState(false)
  const that = !hidden && <b data-move="">that</b>
  return <Example label="移动 that">
    <Result note={noun
      ? hidden ? '读法变了！变成了「我知道猫吃了我的鱼」。想说认识那只猫，得把 that 放回去。' : <>这次认识的是 <strong>the cat</strong>，也就是吃了我的鱼的那只。拿掉 <strong>that</strong>，还能表达这个意思吗？</>
      : hidden ? '意思没变。我知道猫吃了我的鱼。the cat ate my fish 自己就有主语和动词。' : <>这句里我知道一件事。把 <strong>that</strong> 挪到 cat 后面，know 该怎么翻？</>}>
      {phrases(together('I know', !noun && that, <span data-lit={noun && !hidden}>the cat</span>, noun && that), 'ate my fish.')}
    </Result>
    <div className={s.actions}>
      <Action onClick={() => { move(!noun); hide(false) }}>{noun ? '把 that 移到 know 后' : '把 that 移到 cat 后'}</Action>
      <Action onClick={() => hide(!hidden)}>{hidden ? '放回 that' : '拿掉 that'}</Action>
    </div>
  </Example>
}

const sleepExamples = [
  { label: 'sleeps', now: 'sleeps', past: 'slept',
    sentence: (verb: ReactNode) => <>The cat {verb}.</>,
    note: <><strong>sleeps</strong> 变成 <strong>slept</strong>，动词自己就能交代睡觉的时间。</> },
  { label: 'is sleeping', now: 'is', past: 'was',
    sentence: (verb: ReactNode) => <>The cat {verb} <span>sleeping</span>.</>,
    note: <><strong>is</strong> 变成了 <strong>was</strong>，后面还是 <em>sleeping</em>。</> },
  { label: 'sleeping on the sofa', now: 'looks', past: 'looked',
    sentence: (verb: ReactNode) => <>The cat <span>sleeping on the sofa</span> <span className={s.predicate}>{verb} happy.</span></>,
    note: <><em>sleeping on the sofa</em> 认出那只猫。<strong>looks</strong> 变成 <strong>looked</strong>，说它那时看起来很开心。</> },
  { label: 'Sleeping', now: 'helps', past: 'helped',
    sentence: (verb: ReactNode) => <><span>Sleeping</span> {verb} Aju relax.</>,
    note: <>什么能让阿橘放松？睡觉。<em>Sleeping</em> 作主语，变的是 <strong>helps</strong>。</> },
  { label: 'to sleep', now: 'wants', past: 'wanted',
    sentence: (verb: ReactNode) => <>The cat {verb} <span>to sleep</span>.</>,
    note: <>想干什么？<em>to sleep</em>。至于睡着没有，还不知道。</> },
]

export function Sleep() {
  const [i, select] = useState(2)
  const [shown, reveal] = useState(false)
  const { now, past, sentence, note } = sleepExamples[i]
  return <Example label="同一个 sleep">
    <Choices label="换一句读" items={sleepExamples.map(row => row.label)} value={i} select={n => { select(n); reveal(false) }} />
    <Result note={shown ? note : '先猜猜，哪个词得跟着变？'}>
      <div data-row="" className={shown ? undefined : s.guess}>{sentence(shown ? <b>{now}</b> : now)}</div>
      {shown && <div data-row="" className={s.past}>{sentence(<b>{past}</b>)}</div>}
    </Result>
    <Action onClick={() => reveal(!shown)}>{shown ? '自己再想想' : '换成过去'}</Action>
  </Example>
}

const reductions = {
  fish: [
    {
      label: '有 I', start: 'The fish', prefix: 'that', reduced: '', verb: 'I bought', end: 'yesterday is gone.',
      before: <>买鱼的人是 <strong>I</strong>。这里的 <strong>that</strong> 在从句里作宾语，可以省去。</>,
      after: <><em>I bought</em> the fish. 鱼在前面，买鱼的 <em>I</em> 还在。只补一个 that 就行。</>,
    },
    {
      label: '没有 I', start: 'The fish', prefix: 'that was', reduced: '', verb: 'bought', end: 'yesterday is gone.',
      before: <>把 <strong>that was</strong> 一起收起来，留下 <strong>bought</strong>。鱼还是被买的。</>,
      after: <>鱼是被买的。这里的 <em>bought</em> 可以展开成 that was bought。谁买的，没说。</>,
    },
  ],
  noun: [
    {
      label: '我藏鱼', start: "I don't know where", prefix: 'I should', reduced: 'to', verb: 'hide', end: 'the fish.',
      before: <>我拿着鱼，正琢磨自己该往哪儿藏。两个 <strong>I</strong> 都指我。</>,
      after: <>换成 <em>to</em> <em>hide</em>，谁来藏？还是我来藏。</>,
    },
    {
      label: '阿橘藏鱼', start: "I don't know where", prefix: 'Aju should', reduced: 'to', verb: 'hide', end: 'the fish.',
      before: <>读到 <strong>Aju should</strong>，该藏鱼的是阿橘。写短以后，还是它来藏吗？</>,
      after: <>意思变了。换成 <em>to</em> <em>hide</em>，听起来还是我来藏。要让阿橘来藏，得把 Aju should 写回来。</>,
    },
  ],
}

export function Reduce({ kind }: { kind: keyof typeof reductions }) {
  const [i, select] = useState(0)
  const [short, set] = useState(kind === 'fish')
  const examples = reductions[kind]
  const item = examples[i]
  const prefix = short ? item.reduced : item.prefix
  const Mark = short ? 'span' : 'b'
  return <Example label={kind === 'fish' ? '还原买鱼的两句话' : '简化名词性从句'}>
    <Choices label="换一句读" items={examples.map(row => row.label)} value={i} select={n => { select(n); set(kind === 'fish') }} />
    <Result note={short ? item.after : item.before}>
      {phrases(item.start, !!prefix && <Mark>{prefix}</Mark>, <Mark>{item.verb}</Mark>, item.end)}
    </Result>
    <Action onClick={() => set(!short)}>{short ? '还原从句' : '试着简化'}</Action>
  </Example>
}

export function Wash() {
  const [guess, setGuess] = useState(-1)
  return <Example label="谁洗了碗">
    <div className={s.question}>要说「我洗完碗，猫吃了我的鱼」，逗号前面怎么写？</div>
    <Result note={guess < 0 ? '先在心里把前半句说一遍。' : [
      <><em>washing</em> 的是 <strong>the cat</strong>。这下成了「猫洗完了碗，顺便吃了我的鱼」。再试试让「我」露个面。</>,
      <>写出 <strong>I washed</strong> 就清楚了。我洗碗，猫吃鱼，各忙各的。</>,
    ][guess]}>
      {phrases(guess < 0 ? '…' : guess === 0 ? <span>After washing the dishes,</span> : <b>After I washed the dishes,</b>,
        guess === 0 ? <b>the cat</b> : 'the cat', 'ate my fish.')}
    </Result>
    <Choices label="谁来洗碗" items={['After washing the dishes', 'After I washed the dishes']} value={guess} select={setGuess} />
    {guess >= 0 && <button type="button" onClick={() => setGuess(-1)}>再想一次</button>}
  </Example>
}

export function Habit() {
  const [past, choose] = useState(0)
  return <Example label="说习惯还是讲经过">
    <Choices label="朋友想听什么" items={['说习惯', '讲经过']} value={past} select={choose} />
    <Result note={past ? <>中午出了什么事？它吃了我的鱼。用过去式 <strong>ate</strong> 讲经过。</> : <>它平时吃鱼吗？吃。用 <strong>eats</strong> 讲习惯，监控不用停在哪一刻。</>}>
      {phrases('The cat', <b>{past ? 'ate' : 'eats'}</b>, !!past && 'my', 'fish.')}
    </Result>
  </Example>
}

const scenes = [
  {
    label: '看过程',
    now: { point: 1, end: 'my fish', tense: '现在进行时', note: <>正好十二点，你在看直播。<strong>is</strong> <em>eating</em> 说的是眼前这一幕，阿橘还在吃。</>,
      parts: [['is', '把你放在现在。'], ['eating', '让你看到吃鱼的过程。']] },
    past: { point: 1, end: 'my fish', tense: '过去进行时', note: <>晚上回看十二点，<strong>was</strong> 把你带回当时。<em>eating</em> 没变，鱼还没吃完。</>,
      parts: [['was', '把你放在过去的十二点。'], ['eating', '还是同一段过程，所以 eating 没动。']] },
  },
  {
    label: '看结果',
    now: { point: 3, end: 'my fish', tense: '现在完成时', note: <>十二点十分，你端着空盘子。<strong>has</strong> <em>eaten</em>，鱼已经没了。</>,
      parts: [['has', '从眼下往回看。'], ['eaten', 'eat 的过去分词，跟在 has 后面。']] },
    past: { point: 3, end: 'my fish', tense: '过去完成时', note: <>晚上回想，<strong>had</strong> <em>eaten</em> 说的是到家那会儿鱼就已经没了。</>,
      parts: [['had', '站在过去到家的那一刻往回看。'], ['eaten', '到家之前，鱼就已经被吃掉了。']] },
  },
  {
    label: '吃了多久',
    now: { point: 1, end: 'for two minutes', tense: '现在完成进行时', note: <><strong>has</strong> <em>been</em> <em>eating</em>。从十一点五十八分吃到现在，阿橘还没停。</>,
      parts: [['has', '从现在往回数两分钟。'], ['been', 'be 跟在 has 后面，用过去分词 been。'], ['eating', '和前面的 been 一起，让你看到吃鱼的过程。']] },
    past: { point: 1, end: 'for two minutes', tense: '过去完成进行时', note: <><strong>had</strong> <em>been</em> <em>eating</em>。晚上回看，到中午十二点那一刻，阿橘已经吃了两分钟。</>,
      parts: [['had', '站在过去的十二点往回数。'], ['been', 'be 跟在 had 后面，还是 been。'], ['eating', '镜头里的阿橘还在吃。']] },
  },
] as const

const moments = [['11:58', '开吃'], ['12:00', '吃到一半'], ['12:02', '吃完'], ['12:10', '我到家']]

export function Time() {
  const [i, set] = useState(0)
  const [when, shift] = useState(0)
  const [expanded, explain] = useState(false)
  const { parts, end, note, point, tense } = when === 1 ? scenes[i].past : scenes[i].now
  const verb = parts.map(([word]) => word).join(' ')
  const detail = <>
    <small className={s.tense}>{tense}</small>
    {expanded && <ContentReveal animation="inline">
      <div className={s.parts}>{parts.map(([word, text]) =>
        <div key={word}><b lang="en">{word}</b>{text}</div>)}</div>
    </ContentReveal>}
  </>
  return <Example label="吃鱼时间线">
    <div className={s.monitor} aria-hidden="true" data-replay={when === 1}>
      <span>{when ? '回放' : '直播'}</span>
      {point === 1 ? <Aju /> :
        <svg viewBox="0 0 146 94" fill="none" stroke="#634832" strokeWidth="2">
          <ellipse cx="73" cy="72" rx="55" ry="8" fill="#110b07" stroke="none" opacity=".3" />
          <path d="M15 51Q21 75 73 75T131 51Z" fill="#b3cbbe" />
          <ellipse cx="73" cy="51" rx="58" ry="17" fill="#fff2d6" />
          <ellipse cx="73" cy="51" rx="43" ry="10" fill="#e6dbc1" stroke="#aaae9c" />
          <path d="M57 48l3 1m7 4h2m27-4h1" strokeLinecap="round" />
        </svg>}
      <time>{moments[point][0]}</time>
    </div>
    <div className={s.track} aria-hidden="true">
      {moments.map(([clock, moment], n) =>
        <div key={moment} data-lit={n === point}>
          {clock}<i />{moment}
        </div>)}
    </div>
    <div className={s.perspective}>
      <Choices label="站在哪一刻" items={['现在看', '后来回想']} value={when} select={shift} />
      <Choices label="想看什么" items={scenes.map(row => row.label)} value={i} select={set} />
    </div>
    <Result note={note} detail={detail}>
      {phrases('The cat', <button type="button" className={s.together} aria-expanded={expanded} aria-label={'拆开 ' + verb}
        onClick={() => explain(!expanded)}>{spaced(parts.map(([word], n) => n ? <span>{word}</span> : <b>{word}</b>))}</button>, end + '.')}
    </Result>
  </Example>
}

const voices = [
  ['过去发生', '阿橘干了什么？', 'ate', 'was', <>从猫说起，用 <strong>ate</strong>。试试从鱼说起，怎么保住「猫吃鱼」的意思？</>, <><strong>was</strong> 交代过去，be 的形式加 <em>eaten</em> 表示鱼被吃了。</>],
  ['正在发生', '阿橘在干什么？', 'is eating', 'is being', <><strong>is eating</strong> 说猫还在吃。换成从鱼说起，怎么保住这个「在」？</>, <>把被动的 be eaten 放进进行式，be 变成 being。连起来读，<strong>is being</strong> <em>eaten</em>，正在被吃。</>],
  ['已经发生', '阿橘已经吃了什么？', 'has eaten', 'has been', <><strong>has eaten</strong> 说猫已经吃了我的鱼。要从鱼说起，还能看出是「已经」吗？</>, <><strong>has been</strong> 保留了完成式。<strong>been</strong> 是 be 的过去分词，和 <em>eaten</em> 一起构成被动。</>],
] as const
export function Voice() {
  const [i, set] = useState(0)
  const [passive, swap] = useState(false)
  const [agent, show] = useState(true)
  const [, question, active, aux, activeNote, note] = voices[i]
  return <Example label="主动和被动">
    <div id="voice-switch" data-lab-anchor="" className={s.perspective}>
      <Choices label="朋友问什么" items={[question, '你买的鱼呢？']} value={passive ? 1 : 0} select={n => { swap(n === 1); show(true) }} />
      <Choices label="保留时间信息" items={voices.map(row => row[0])} value={i} select={set} />
    </div>
    <Result note={passive ? note : activeNote}>
      {passive ? phrases(<span>My fish</span>, <b>{aux}</b>, <span>{agent ? 'eaten' : 'eaten.'}</span>, agent && 'by the cat.')
        : phrases('The cat', <b>{active}</b>, <span>my fish.</span>)}
    </Result>
    {passive && <Action onClick={() => show(!agent)}>{agent ? '隐去吃鱼的猫' : '补回 by the cat'}</Action>}
  </Example>
}

const mailText = 'The email you sent me yesterday says that the meeting planned for Friday has been canceled.'

function MailSearch({ onFound }: { onFound: () => void }) {
  const [stage, setStage] = useState<'read' | 'email' | 'meeting'>('read')
  const meeting = stage === 'meeting'
  const hints = {
    sent: <>谁发的？you <em>sent</em>，发邮件的是你。先把 you sent me yesterday 放一放，接着读 <strong>The email</strong> …</>,
    planned: meeting
      ? <>还记得 the fish bought yesterday 吗？鱼是被买回来的，会是被安排在周五的。补成 that was <em>planned</em> for Friday，这场会后来怎么了？</>
      : <>原定周五的是会议。咱们还在等 <strong>The email</strong> 后面的话，往前找找看。</>,
    'has been canceled': <>取消的是会议。先往前找找，哪个词能接上 <strong>The email</strong>？</>,
  }
  const [tried, tryWord] = useState<keyof typeof hints | null>(null)
  function next(phase: typeof stage) {
    tryWord(null)
    setStage(phase)
  }
  const choice = (word: keyof typeof hints | 'says') =>
    <button type="button" aria-pressed={tried === word} onClick={() => {
      if (word === 'says') next('meeting')
      else if (meeting && word === 'has been canceled') onFound()
      else tryWord(word)
    }}>{word}</button>
  const prompt = meeting
    ? <><strong>The email</strong> <strong>says</strong> … 邮件里说……再往下读，哪几个词接上了 <strong>the meeting</strong>？</>
    : <><strong>The email</strong> … 这封邮件怎么了？点一下能接上它的那一处。</>
  return <>
    {stage === 'read' ? <MailDates onRead={() => next('email')} />
      : <Result note={tried ? hints[tried] : prompt}>
      <b>The email</b> you {meeting ? 'sent' : choice('sent')} me yesterday {meeting ? <b>says</b> : choice('says')} that{' '}
      <b data-lit={meeting}>the meeting</b> {choice('planned')} for Friday {choice('has been canceled')}.
    </Result>}
    {stage !== 'read' && <button type="button" onClick={() => next(meeting ? 'email' : 'read')}>退一步</button>}
  </>
}

const mailDetails = [
  ['谁发的', <>你昨天发给我的。发给谁？<strong>me</strong>。发了什么？the email。</>],
  ['哪场会', <>原定周五开的那场。把 <strong>planned for Friday</strong> 还原成 that was planned for Friday。</>],
  ['谁取消的', '邮件没说。就像 My fish was eaten. 只讲鱼的下落，这里只说会取消了。'],
] as const

function MailDates({ onRead }: { onRead: () => void }) {
  const [canceled, setCanceled] = useState(true)
  const [date, choose] = useState(-1)
  const feedback = canceled ? [
    { part: 'sent', note: <><strong>yesterday</strong> 跟着 <strong>sent</strong>。昨天发的是邮件。还记得那条鱼吗？昨天买的，未必是昨天吃的。</> },
    { part: 'planned', note: <><strong>planned for Friday</strong>，周五是原定开会的日子。哪天决定取消，句子里写了吗？</> },
    { part: 'canceled', note: <><strong>has been canceled</strong> 只说会已取消。昨天发的邮件，也没说会究竟是哪天取消的。</> },
  ] : [
    { part: 'sent', note: <><strong>yesterday</strong> 跟着 <strong>sent</strong>。昨天发的邮件里，说的是哪天的会？</> },
    { part: 'planned', note: <><strong>planned for Friday</strong>，周五是原定开会的日子。</> },
    { part: 'planned', note: <>找找 <strong>planned for</strong> 后面跟着哪一天。</> },
  ]
  const question = canceled ? '会议是哪天被取消的？' : '取消的是原定哪天开的会？'
  const evidence = feedback[date]?.part
  function switchQuestion() {
    setCanceled(!canceled)
    choose(-1)
  }
  return <>
    <Result note={feedback[date]?.note ?? question}>
      {evidence ? <>The email <b data-lit={evidence === 'sent'}>you sent me yesterday</b> says that the meeting{' '}
        <b data-lit={evidence === 'planned'}>planned for Friday</b> <b data-lit={evidence === 'canceled'}>has been canceled</b>.</> : mailText}
    </Result>
    <Choices label={question} items={['昨天', '周五', '邮件没说']} value={date} select={choose} />
    <div className={s.actions}>
      <Action onClick={switchQuestion}>{canceled ? '再看开会日期' : '回到取消日期'}</Action>
      <button type="button" onClick={onRead}>我读完了，看看怎么拆</button>
    </div>
  </>
}

function MailSummary({ readMessage }: { readMessage: () => void }) {
  const [expanded, expand] = useState(false)
  return <Result note={expanded ? <>It 指的是 <strong>The email</strong>。那 this 指的是哪件事？</> : '和 I know this. 一样短。哪个词里藏着那条消息？点开看看。'}>
    {phrases(expanded ? <b>The email</b> : <button type="button" onClick={() => expand(true)}>It</button>,
      'says', <span className={s.plain}><button type="button" onClick={readMessage}>this</button>.</span>)}
  </Result>
}

const mailSteps = [
  {
    action: '补回去看看',
    content: (focus: number) => <Result note={mailDetails[focus]?.[1] ?? '还记得买鱼的两种说法吗？这里哪一处补 that，哪一处补 that was？'}>
      <b data-lit={focus === -1}>The email</b> <b data-lit={focus === 0}>you sent me yesterday</b>{' '}
      <b data-lit={focus === -1}>says</b> that <b data-lit={focus === -1}>the meeting</b>{' '}
      <b data-lit={focus === 1}>planned for Friday</b> <b data-lit={focus === -1 || focus === 2}>has been canceled</b>.
    </Result>,
  },
  {
    action: '收起邮件和会议的细节',
    content: () => <div className={s.restored}>
      <Result note={<>谁发的？你。发了什么？把邮件放回去，you sent me the email。跟 I bought 那句一样，只补一个 <strong>that</strong>。</>}>
        the email <b>that</b> you sent me yesterday
      </Result>
      <Result note={<>要是只补 that，倒成了会议自己在做安排。跟 bought yesterday 一样，这里能补回 <strong>that was</strong>。</>}>
        the meeting <b>that was</b> planned for Friday
      </Result>
    </div>,
  },
  {
    action: '看看能缩到多短',
    content: () => <Result note="试着用 it 指那封邮件，再用 this 代替邮件里说的事。这句话还剩几个词？">
      The email says that the meeting has been canceled.
    </Result>,
  },
  {
    content: (_focus: number, next: () => void) => <MailSummary readMessage={next} />,
  },
  {
    content: () => <Result note={<>昨天发的邮件，原定周五的会。<strong>has been canceled</strong> 只说会议已取消，没说哪天取消。</>}>The meeting <b>has been canceled</b>.</Result>,
  },
]

function MailReview({ restart }: { restart: () => void }) {
  const [step, move] = useState(0)
  const [focus, inspect] = useState(-1)
  function go(next: number) {
    inspect(-1)
    move(next)
  }
  const current = mailSteps[step]
  const advance = () => go(step + 1)
  return <>
    <Sentence passage={step}>{current.content(focus, advance)}</Sentence>
    <div className={s.actions}>
      <Action onClick={current.action ? advance : restart}>{current.action ?? '回到邮件'}</Action>
      <Action onClick={step > 0 ? () => go(step - 1) : restart}>{step > 0 ? '退一步' : '再找一次主干'}</Action>
    </div>
    {step === 0 && <Choices label="核对邮件" items={mailDetails.map(row => row[0])} value={focus}
      select={n => inspect(n === focus ? -1 : n)} />}
  </>
}

export function Letter() {
  const [found, setFound] = useState(false)
  const vocabulary = <details className={s.translation}>
    <summary>有几个词不认识？</summary>
    email 邮件，sent 发给，says 说，meeting 会议，planned 安排，canceled 取消。
  </details>
  if (useContext(lessonMode) === 'read') return <>
    <blockquote><p lang="en">{mailText}</p></blockquote>
    {vocabulary}
  </>
  return <Example label="读一封邮件">
    {found ? <MailReview restart={() => setFound(false)} /> : <MailSearch onFound={() => setFound(true)} />}
    {vocabulary}
  </Example>
}

export function Train({ children }: { children: ReactNode }) {
  if (useContext(lessonMode) === 'read') return <>{children}</>
  return <>
    <TrainHint />
    <details>
      <summary>写好了，看看我怎么回</summary>
      {children}
    </details>
  </>
}

function TrainHint() {
  const [answer, choose] = useState(-1)
  return <details data-knowledge-exclude="">
    <summary>还没想好怎么合成一句？先挑出主干</summary>
    <Example label="选出发车消息的主干">
      <div className={s.question}>要让朋友赶上车，最要紧的是哪句话？</div>
      <Choices label="用哪句作主干" items={['We usually take the train at eight.', 'The train will leave at seven tomorrow.']}
        value={answer} select={choose} />
      {answer !== -1 && <>
        {answer === 0
          ? <Result note={<><strong>at eight</strong> 说的是平时的习惯。只看到 eight，朋友明天可能还是七点半到。</>}>
            {phrases('We usually take', 'the train', <b>at eight.</b>)}
          </Result>
          : <Result note={<><strong>at seven tomorrow</strong>，明天七点开。再把平时坐哪班车的线索放到 train 后面。take 后面不用重复写 the train。</>}>
            {phrases('The train', <span>…</span>, <b>will leave at seven tomorrow.</b>)}
          </Result>}
        <button type="button" onClick={() => choose(-1)}>自己再想想</button>
      </>}
    </Example>
  </details>
}

export function Recap() {
  return <nav className={s.recap} aria-label="语法回看">
    {[
      ['2', '修饰', '两个 very 各修饰谁？'], ['1', '简单句', '话说完了吗？'], ['3', '从句', '知道事，还是认识猫？'],
      ['4', '简化', '谁洗了碗？'], ['5', '时态', '直播还是回放？'], ['6', '语态', '谁买的鱼？'],
    ].map(([id, topic, question], i) =>
      <a key={id} href={'#heading-' + id}><small>0{i + 1} · {topic}</small>{question}</a>)}
  </nav>
}
