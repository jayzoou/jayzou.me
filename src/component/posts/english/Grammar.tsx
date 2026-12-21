import { Fragment, useContext, useState, type ReactElement, type ReactNode } from 'react'
import ContentReveal from '../../ContentReveal'
import { lessonMode } from '../event-loop/lessonMode'
import Sentence from './Sentence'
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

function Result({ children, note }: { children: ReactNode; note: string }) {
  return <div aria-live="polite" aria-atomic="true">
    <Sentence>{children}</Sentence>
    <div className={s.note} key={note}>{note}</div>
  </div>
}

function Steps({ steps, primary = false }: {
  steps: { sentence: ReactNode; note: string; action: string }[]
  primary?: boolean
}) {
  const [step, setStep] = useState(0)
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
      <button type="button" className={primary ? s.primary : undefined} onClick={() => setStep((step + 1) % steps.length)}>
        {action}{primary && <span aria-hidden="true"> ↻</span>}
      </button>
      {step > 0 && <button type="button" onClick={() => setStep(step - 1)}>退一步</button>}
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
    { sentence: start, note: '知道的是哪件事？想想 this 可以换成哪句话。', action: '展开 this' },
    { sentence: core, note: '家里有三只猫。「在沙发上睡觉」这段话，接在哪个词后面好呢？', action: '认出哪只猫' },
    { sentence: choose, note: attempt === 'that'
      ? '这个 that 引出我知道的事。它自己可以省。再找找，哪一个 that 说的是那只猫？'
      : '哪一个 that 能带着 is 一起收起来？点点句子里的 that。', action: '' },
    { sentence: attach, note: attempt === 'sleeping'
      ? '我回来以后才看到它在睡觉。监控拍到我出门时，它对鱼做了什么？'
      : '还剩 while I was out。我出门那会儿，阿橘在睡觉，还是在吃鱼？点一下那个动作。', action: '' },
    { sentence: story, note: 'while I was out 跟着 ate。阿橘趁我出门吃了鱼，现在正睡在沙发上呢。', action: '再搭一次' },
  ]
  const { sentence, note, action } = steps[step]
  return <section className={s.replay} aria-label="搭回开头的长句" hidden={useContext(lessonMode) === 'read'} data-knowledge-exclude="">
    <Result note={note}>{sentence}</Result>
    <div className={s.actions} data-knowledge-exclude="">
      {action && <button type="button" className={s.primary} onClick={() => go((step + 1) % steps.length)}>{action} <span aria-hidden="true">↻</span></button>}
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
        { sentence: core, note: '我知道猫吃了我的鱼。把「猫吃了我的鱼」整件事换成 this 试试。', action: '再缩成三个词' },
        { sentence: start, note: '我知道这件事。刚刚那么长一串，都放进了 this 里。', action: '看看收起了什么' },
        { sentence: story, note: '沙发上睡觉的那只猫，趁我出门吃了我的鱼。两段细节各有用处。', action: '自己再读一遍' },
      ]} />
    </div>
  </div>
}

export function Pause() {
  return <Example label="少一个 is">
    <Steps steps={[
      { sentence: phrases('The cat', <b>is</b>, 'sleeping on the sofa.'),
        note: '猫正在沙发上睡觉。话说完了。', action: '拿掉 is' },
      { sentence: phrases('The cat', <span>sleeping on the sofa</span>, '…'),
        note: '睡在沙发上的那只猫啊…… 它怎么了？', action: '接上 ate my fish' },
      { sentence: phrases('The cat', <span>sleeping on the sofa</span>, <b>ate</b>, 'my fish.'),
        note: 'sleeping 帮你挑出那只猫。ate 才接上了 The cat，告诉你它干了什么。', action: '换回睡觉那句' },
    ]} />
  </Example>
}

export function Restore() {
  const [cat, setCat] = useState(false)
  const [time, setTime] = useState(false)
  const note = cat
    ? time ? '沙发上那只，趁我出门吃的。这下两件事都交代清楚了。' : '这回他直奔沙发。至于什么时候吃的，这句还没说。'
    : time ? '我出门的时候吃的。室友还在等，三只猫里到底要抱哪只？' : '加回一段话，让室友知道该抱哪只猫。'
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
  { verb: 'sleeps', prompt: '说到这里，可以停下来了吗？', rest: [], hint: '猫睡觉。谁，做什么。话已经说完了。' },
  { verb: 'is', prompt: '猫怎么了？', rest: [['hungry', '什么状态 · 表语']], hint: '猫饿了。hungry 说的还是猫，is 把它们连起来。' },
  { verb: 'eats', prompt: '说到这儿也能停。要是我想把食物也说出来呢？', rest: [['fish', '吃什么 · 宾语']], hint: '猫吃鱼。fish 是吃这个动作的对象。' },
  { verb: 'gives', prompt: '猫给了……你还在等我说什么？', rest: [['me', '给谁 · 间接宾语'], ['a gift', '给什么 · 直接宾语']], hint: '猫给我一份礼物。我收到礼物，我和礼物是两回事。' },
  { verb: 'makes', prompt: '猫让……这回你在等什么？', rest: [['me', '让谁 · 宾语'], ['happy', '变怎样 · 宾语补足语']], hint: '猫让我开心。happy 说的是谁？把后半句拆出来看看，I am happy.' },
]

export function Skeleton() {
  const [index, select] = useState(0)
  const [filled, fill] = useState(false)
  const { verb, rest, prompt, hint } = patterns[index]
  return <Example label="五种句型">
    <Choices label="换一个动词" items={patterns.map(item => item.verb)} value={index} select={n => { select(n); fill(false) }} />
    <div aria-live="polite" aria-atomic="true">
      <div className={s.slots}>
        {[['The cat', '谁 · 主语'], [verb, index === 1 ? '连接 · 系动词' : '做什么 · 动词'], ...(filled ? rest : [])].map(([word, role]) =>
          <div key={word}>
            <div lang="en">{word}</div>
            <small>{role.split(' · ').slice(0, filled ? 2 : 1).map(part => <span key={part}>{part}</span>)}</small>
          </div>)}
        {!filled && rest.length > 0 && <span aria-hidden="true">…</span>}
      </div>
      <div className={s.note} key={filled ? hint : prompt}>{filled ? hint : prompt}</div>
    </div>
    <button type="button" onClick={() => fill(!filled)}>{filled ? '再想想' : rest.length ? '把话说完' : '说完了吗？'}</button>
  </Example>
}

export function Grow() {
  const [focus, set] = useState(1)
  const [view, show] = useState<'eat' | 'cat' | 'it'>('eat')
  const details = ['只剩 The cat eats fish. 猫、吃、鱼，三者的关系没变。', 'little 和 black 都在描写 cat。哪只猫？那只小黑猫。', '怎么吃？慢慢吃。slowly 是副词，给 eats 加细节。', '在哪儿吃？in the kitchen 这一小串叫介词短语，交代吃鱼的地点。']
  const extra = (i: number, word: string) => <button type="button" aria-pressed={focus === i}
    onClick={() => set(i)}>{word}</button>
  return <Example label="修饰关系">
    {view === 'it' ? <Result note="从 the 到 sofa，全在这一个 it 里。找到谁？还是刚才那只猫。">
      {phrases('I found', <b>it.</b>)}
    </Result>
      : view === 'cat' ? <Result note="哪只小黑猫？刚才在沙发上睡觉的那只。用 it 换掉猫，后面那一串还用留吗？">
      {phrases('I found', 'the little black', <b>cat</b>, <span>that was sleeping</span>, <span>on the sofa.</span>)}
    </Result> : <Result note={details[focus]}>
      {phrases('The', focus > 0 && extra(1, 'little black'), <b data-lit={focus === 1}>cat</b>,
        focus > 0 && extra(2, 'slowly'), <b data-lit={focus >= 2}>eats</b>, focus ? 'fish' : 'fish.',
        focus > 0 && <span className={s.plain}>{extra(3, 'in the kitchen')}.</span>)}
    </Result>}
    <div className={s.actions}>
      {view === 'eat' && <button type="button" onClick={() => set(focus ? 0 : 1)}>{focus ? '只看骨架' : '放回细节'}</button>}
      {view !== 'eat' && <button type="button" onClick={() => show(view === 'it' ? 'cat' : 'it')}>{view === 'it' ? '展开 it' : '换成 it'}</button>}
      <button type="button" onClick={() => show(view === 'eat' ? 'cat' : 'eat')}>{view === 'eat' ? '哪只小黑猫' : '回到吃鱼那句'}</button>
    </div>
  </Example>
}

export function ReadAlong() {
  return <Example label="顺着英语读">
    <Steps steps={[
      { sentence: phrases('I found the', <b>cat</b>), note: '我找到那只猫了。哪只？', action: '接着读' },
      { sentence: phrases('I found the', <b>cat</b>, <span>that ate the</span>, <span>fish</span>), note: '就是吃了那条鱼的那只。哪条鱼？', action: '再读一段' },
      { sentence: phrases('I found the', 'cat', 'that ate the', <b>fish</b>, <span>that I bought yesterday.</span>),
        note: '那条鱼是我昨天买的。昨天说的是买鱼，吃鱼是哪天还不知道。', action: '连起来说' },
      { sentence: phrases('I found the', 'cat', 'that ate the', 'fish', 'that I bought yesterday.'),
        note: '猫找到了。就是它吃了那条鱼。哪条？我昨天买的那条。', action: '再顺着读一次' },
    ]} />
  </Example>
}

export function Only() {
  const [first, set] = useState(true)
  return <Example label="移动 only">
    <Result note={first ? '吃鱼的只有阿橘。那几只虾呢？你能看出来吗？' : '阿橘只吃了鱼，旁边的虾它没动。'}>
      {phrases(first && <b data-move="">Only</b>, 'Aju ate', !first && <b data-move="">only</b>, 'the fish.')}
    </Result>
    <button type="button" onClick={() => set(!first)}>把 only 移到 {first ? 'the fish' : 'Aju'} 前面</button>
  </Example>
}

const clauses = [
  {
    label: '知道什么', base: 'I know', short: 'something', full: 'that the cat ate my fish',
    prompt: '我知道一件事。什么事？', note: '知道什么？这一整件事。',
    first: 'I know something.', second: 'The cat ate my fish.', hint: '第二句说的就是 something，用 that 把这件事放进去。',
  },
  {
    label: '哪只猫', base: 'I found', short: 'the black cat', full: 'the cat that ate my fish',
    prompt: '我找到了那只黑猫。还能怎么认出它？', note: '从 black 换成 that ate my fish，线索变了，问的还是「哪只猫」。',
    first: 'I found the cat.', second: 'The cat ate my fish.', hint: '第二句又说到了同一只猫，换成 that，跟在第一句的 cat 后面。',
  },
  {
    label: '什么时候', base: 'The cat ate my fish', short: 'yesterday', full: 'while I was out',
    prompt: '猫昨天吃了我的鱼。还能怎么说时间？', note: '这回说的是「我出门的时候」。是哪一天，光凭这句还不知道。',
    first: 'The cat ate my fish.', second: 'I was out.', hint: '我出门的那段时间，猫吃了鱼。用 while 把时间交代清楚。',
  },
]

export function Embed() {
  const [i, set] = useState(0)
  const [mode, show] = useState<'short' | 'full' | 'split'>('short')
  const { base, short, full, prompt, note, first, second, hint } = clauses[i]
  return <Example label="三种从句">
    <Choices label="要补哪种信息" items={clauses.map(item => item.label)} value={i} select={n => { set(n); show('short') }} />
    <Result note={mode === 'split' ? hint : mode === 'full' ? note : prompt}>
      {mode === 'split' ? phrases(first, <span>{second}</span>) : phrases(base, <b>{mode === 'full' ? full : short}.</b>)}
    </Result>
    <div className={s.actions}>
      {mode !== 'split' && <button type="button" onClick={() => show(mode === 'full' ? 'short' : 'full')}>{mode === 'full' ? '换回几个词' : '用一句话回答'}</button>}
      {mode !== 'short' && <button type="button" onClick={() => show(mode === 'split' ? 'full' : 'split')}>{mode === 'split' ? '重新接起来' : '看看怎么接起来的'}</button>}
    </div>
  </Example>
}

const questions = [
  {
    label: '告诉你一件事', original: phrases('The cat', <b>ate</b>, 'my fish.'),
    joined: phrases('I know', <span>that</span>, 'the cat', <b>ate</b>, 'my fish.'),
    note: '我知道这件事。用 that 接上去，原来那句话的顺序一点也没动。',
  },
  {
    label: '到底吃没吃', original: phrases(<b>Did</b>, 'the cat', <b>eat</b>, 'my fish?'),
    joined: phrases('I wonder', <span>whether</span>, 'the cat', <b>ate</b>, 'my fish.'),
    note: '吃了，还是没吃？用 whether 接起来。原来的 did 和 eat 变回了 ate。',
  },
  {
    label: '藏在哪儿', original: phrases(<span>Where</span>, <b>did</b>, 'the cat', <b>hide</b>, 'my fish?'),
    joined: phrases('I wonder', <span>where</span>, 'the cat', <b>hid</b>, 'my fish.'),
    note: 'where 留在前面，后面先说猫，再说它做了什么。did 和 hide 变回了 hid。',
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
    <button type="button" onClick={() => join(!joined)}>{joined ? '拿出来' : '放进去'}</button>
  </Example>
}

export function MoveClause() {
  const [i, select] = useState(0)
  const [before, note] = [
    ['I know', '我知道猫吃了什么。知道什么？这一块作宾语。'],
    ['', '猫吃的东西吓了我一跳。什么吓了我？这一块作主语。'],
    ['The question is', '问题是猫吃了什么。跟在 is 后面，说清问题是什么，作表语。'],
  ][i]
  return <Example label="换个位置">
    <Result note={note}>{before ? phrases(before, <b>what the cat ate.</b>) : phrases(<b>What the cat ate</b>, 'surprised me.')}</Result>
    <Choices label="把这一块放在哪儿" items={['放在 know 后', '搬到句首', '放在 is 后']} value={i} select={select} />
  </Example>
}

export function Relative() {
  const [i, select] = useState(0)
  return <Example label="两句话里的猫和鱼">
    <Choices label="说的是谁" items={['吃鱼的猫', '我买的鱼']} value={i} select={select} />
    <Steps key={i} steps={i === 0 ? [
      { sentence: phrases('I found', 'the cat.', 'The cat', 'ate my fish.'), note: '我找到了那只猫。哪只？第二句话里就有它。', action: '找出同一只猫' },
      { sentence: phrases('I found', <span>the cat.</span>, <b>The cat</b>, 'ate my fish.'), note: '第二句是谁吃鱼？把作主语的 The cat 换成 that。', action: '合成一句' },
      { sentence: phrases('I found', <span>the cat</span>, <b>that</b>, 'ate my fish.'), note: 'that 替猫作 ate 的主语。在这里直接去掉它，吃鱼的主语就没了。', action: '拆成两句' },
    ] : [
      { sentence: phrases('The fish', 'was expensive.', 'I bought', 'the fish', 'yesterday.'), note: '这条鱼可贵了。哪条？我昨天买的那条。', action: '找出同一条鱼' },
      { sentence: phrases(<span>The fish</span>, 'was expensive.', 'I bought', <b>the fish</b>, 'yesterday.'), note: '我买了什么？把 bought 后面的 the fish 换成 that，提到 I 前面。', action: '合成一句' },
      { sentence: phrases(<span>The fish</span>, <b>that</b>, 'I bought yesterday', 'was expensive.'), note: '先读 The fish was expensive. 中间那一段帮你认出是哪条鱼。试试只拿掉 that。', action: '省掉 that' },
      { sentence: phrases(<span>The fish</span>, <b>I bought yesterday</b>, 'was expensive.'), note: '买鱼的 I 还在。往 bought 后面放回那条鱼，正好是 I bought the fish yesterday.', action: '拆成两句' },
    ]} />
  </Example>
}

export function When() {
  const [i, select] = useState(0)
  const [before, note] = [
    ['I know', '我知道它什么时候睡着的。把后半句换成 this，得到 I know this. 名词性从句作宾语。'],
    ['I remember the moment', '我记得它睡着的那一刻。哪个 moment？关系从句跟在它后面。'],
    ['I was washing the dishes', '它睡着的时候，我正在洗碗。换成 then，照样交代时间。这是状语从句。'],
  ][i]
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
      ? hidden ? '读法变了！变成了「我知道猫吃了我的鱼」。想说认识那只猫，得把 that 放回去。' : '答上了。我认识那只吃了我的鱼的猫。拿掉 that，还能表达这个意思吗？'
      : hidden ? '意思没变。我知道猫吃了我的鱼。the cat ate my fish 自己就有主语和动词。' : '先读 A，再把 that 往后挪两个词。想想 know 该怎么翻。'}>
      {phrases('I know', !noun && that, <span data-lit={noun && !hidden}>the cat</span>, noun && that, 'ate my fish.')}
    </Result>
    <div className={s.actions}>
      <button type="button" onClick={() => { move(!noun); hide(false) }}>把 that 移到 {noun ? 'know' : 'cat'} 后</button>
      <button type="button" onClick={() => hide(!hidden)}>{hidden ? '放回 that' : '拿掉 that'}</button>
    </div>
  </Example>
}

const sleepExamples = [
  { label: 'sleeps', now: 'sleeps', past: 'slept',
    sentence: (verb: ReactNode) => <>The cat {verb}.</>,
    note: '这回睡觉的时间，sleep 自己就能交代。' },
  { label: 'is sleeping', now: 'is', past: 'was',
    sentence: (verb: ReactNode) => <>The cat {verb} <span>sleeping</span>.</>,
    note: 'is 变成了 was，后面还是 sleeping。' },
  { label: 'sleeping on the sofa', now: 'looks', past: 'looked',
    sentence: (verb: ReactNode) => <>The cat <span>sleeping on the sofa</span> <span className={s.predicate}>{verb} happy.</span></>,
    note: '哪只猫？睡在沙发上的那只。它怎么样？看起来很开心。' },
  { label: 'Sleeping', now: 'helps', past: 'helped',
    sentence: (verb: ReactNode) => <><span>Sleeping</span> {verb} Aju relax.</>,
    note: '什么能让阿橘放松？睡觉。Sleeping 作主语，变的是 helps。' },
  { label: 'to sleep', now: 'wants', past: 'wanted',
    sentence: (verb: ReactNode) => <>The cat {verb} <span>to sleep</span>.</>,
    note: '想干什么？to sleep。至于睡着没有，还不知道。' },
]

export function Sleep() {
  const [i, select] = useState(2)
  const [shown, reveal] = useState(false)
  const { now, past, sentence, note } = sleepExamples[i]
  return <Example label="同一个 sleep">
    <Choices label="换一句读" items={sleepExamples.map(row => row.label)} value={i} select={n => { select(n); reveal(false) }} />
    <Result note={shown ? note : '先猜猜，哪个词得跟着变？'}>
      {shown ? <><div>{sentence(<b>{now}</b>)}</div><div className={s.past}>{sentence(<b>{past}</b>)}</div></>
        : <div className={s.guess}>{sentence(now)}</div>}
    </Result>
    <button type="button" onClick={() => reveal(!shown)}>{shown ? '自己再想想' : '换成过去'}</button>
  </Example>
}

const reductions = {
  relative: [
    {
      label: '猫在睡觉', start: 'The cat', prefix: 'that is', reduced: '', verb: 'sleeping', end: 'on the sofa is Aju.',
      before: '一个 is 讲睡觉，一个 is 告诉你它是谁。想想哪一个得留下。',
      after: 'The cat … is Aju. 后面那个 is 接回了猫。留下 sleeping on the sofa，照样认得出是哪只。',
    },
    {
      label: '鱼被钓起', start: 'The fish', prefix: 'that was', reduced: '', verb: 'caught', end: 'by Dad is gone.',
      before: '鱼是被爸爸钓上来的。补回 that was，这一段就和睡在沙发上的猫一样好认了。',
      after: '鱼钓到了什么？读到 by Dad，再想想谁钓了谁。那鱼怎么了？',
    },
  ],
  noun: [
    {
      label: '我藏鱼', start: "I don't know where", prefix: 'I should', reduced: 'to', verb: 'hide', end: 'the fish.',
      before: '我拿着鱼，正琢磨自己该往哪儿藏。两个 I 都指我。',
      after: '谁来藏？还是我来藏。',
    },
    {
      label: '阿橘藏鱼', start: "I don't know where", prefix: 'Aju should', reduced: 'to', verb: 'hide', end: 'the fish.',
      before: '这回轮到阿橘藏鱼。我也不知道它该往哪儿藏。',
      after: '意思变了。听起来还是我来藏。要让阿橘来藏，得把 Aju should 写回来。',
    },
  ],
}

export function Reduce({ kind }: { kind: keyof typeof reductions }) {
  const [i, select] = useState(0)
  const [short, set] = useState(false)
  const examples = reductions[kind]
  const item = examples[i]
  const prefix = short ? item.reduced : item.prefix
  const Mark = short ? 'span' : 'b'
  return <Example label={kind === 'relative' ? '简化关系从句' : '简化名词性从句'}>
    <Choices label="换一句读" items={examples.map(row => row.label)} value={i} select={n => { select(n); set(kind === 'relative' && n === 1) }} />
    <Result note={short ? item.after : item.before}>
      {phrases(item.start, !!prefix && <Mark>{prefix}</Mark>, <Mark>{item.verb}</Mark>, item.end)}
    </Result>
    <button type="button" onClick={() => set(!short)}>{short ? '还原从句' : '试着简化'}</button>
  </Example>
}

export function Wash() {
  const [guess, setGuess] = useState(-1)
  return <Example label="谁洗了碗">
    <div className={s.question}>要说「我洗完碗，猫吃了我的鱼」，逗号前面怎么写？</div>
    <Result note={guess < 0 ? '先在心里把前半句说一遍。' : [
      '这下成了「猫洗完了碗，顺便吃了我的鱼」。再试试让「我」露个面。',
      '这回清楚了。我洗碗，猫吃鱼，各忙各的。',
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
    <Result note={past ? '中午出了什么事？它吃了我的鱼。用过去式 ate 讲经过。' : '它平时吃鱼吗？吃。讲习惯，监控不用停在哪一刻。'}>
      {phrases('The cat', <b>{past ? 'ate' : 'eats'}</b>, !!past && 'my', 'fish.')}
    </Result>
  </Example>
}

const scenes = [
  {
    label: '看过程',
    now: { point: 1, end: 'my fish', tense: '现在进行时', note: '正好十二点，你在看直播。鱼还没吃完。',
      parts: [['is', '把你放在现在。'], ['eating', '让你看到吃鱼的过程。']] },
    past: { point: 1, end: 'my fish', tense: '过去进行时', note: '晚上回看十二点，还是吃到一半的画面。',
      parts: [['was', '把你放在过去的十二点。'], ['eating', '还是同一段过程，所以 eating 没动。']] },
  },
  {
    label: '看结果',
    now: { point: 3, end: 'my fish', tense: '现在完成时', note: '十二点十分，你端着空盘子，眼下没鱼吃了。',
      parts: [['has', '从眼下往回看。'], ['eaten', 'eat 的过去分词，跟在 has 后面。']] },
    past: { point: 3, end: 'my fish', tense: '过去完成时', note: '晚上回想，到家那会儿鱼就已经没了。',
      parts: [['had', '站在过去到家的那一刻往回看。'], ['eaten', '到家之前，鱼就已经被吃掉了。']] },
  },
  {
    label: '吃了多久',
    now: { point: 1, end: 'for two minutes', tense: '现在完成进行时', note: '现在十二点，从十一点五十八分吃到现在，阿橘还没停。',
      parts: [['has', '从现在往回数两分钟。'], ['been', 'be 跟在 has 后面，用过去分词 been。'], ['eating', '和前面的 been 一起，让你看到吃鱼的过程。']] },
    past: { point: 1, end: 'for two minutes', tense: '过去完成进行时', note: '晚上回看，到中午十二点那一刻，阿橘已经吃了两分钟。',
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
    <Result note={note}>
      The cat <button type="button" aria-expanded={expanded} aria-label={'拆开 ' + verb}
        onClick={() => explain(!expanded)}><b key={verb}>{parts[0][0]}</b>{verb.slice(parts[0][0].length)}</button> {end}.
    </Result>
    <small className={s.tense} key={tense}>{tense}</small>
    {expanded && <ContentReveal animation="inline" key={verb}>
      <div className={s.parts}>{parts.map(([word, detail]) =>
        <div key={word}><b lang="en">{word}</b>{detail}</div>)}</div>
    </ContentReveal>}
  </Example>
}

const voices = [
  ['过去发生', '阿橘干了什么？', 'ate', 'was', '从猫说起，用 ate。试试从鱼说起，怎么保住「猫吃鱼」的意思？', 'was 交代过去，be 的形式加 eaten 表示鱼被吃了。'],
  ['正在发生', '阿橘在干什么？', 'is eating', 'is being', '猫还在吃。换成从鱼说起，怎么保住这个「在」？', 'is being 表示正在经历这个动作。being 是 be 的 -ing 形式，和 eaten 一起构成被动。'],
  ['已经发生', '阿橘已经吃了什么？', 'has eaten', 'has been', '猫已经吃了我的鱼。要从鱼说起，还能看出是「已经」吗？', 'has been 保留了完成式。been 是 be 的过去分词，和 eaten 一起构成被动。'],
]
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
      {passive ? phrases(<span>My fish</span>, <b>{aux}</b>, agent ? 'eaten' : 'eaten.', agent && 'by the cat.')
        : phrases('The cat', <b>{active}</b>, <span>my fish.</span>)}
    </Result>
    {passive && <button type="button" onClick={() => show(!agent)}>{agent ? '隐去吃鱼的猫' : '补回 by the cat'}</button>}
  </Example>
}

const mailText = 'The email you sent me yesterday says that the meeting planned for Friday has been canceled.'

function MailSearch({ onFound }: { onFound: () => void }) {
  const [stage, setStage] = useState<'read' | 'email' | 'meeting'>('read')
  const meeting = stage === 'meeting'
  const hints = {
    sent: '谁发的？you sent，发邮件的是你。先把 you sent me yesterday 放一放，接着读 The email …',
    planned: meeting
      ? '还记得 the fish bought yesterday 吗？鱼是被买回来的，会是被安排在周五的。补成 that was planned for Friday，这场会后来怎么了？'
      : '原定周五的是会议。咱们还在等 The email 后面的话，往前找找看。',
    'has been canceled': '取消的是会议。先往前找找，哪个词能接上 The email？',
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
    ? 'The email says … 邮件里说……再往下读，哪几个词接上了 the meeting？'
    : 'The email … 这封邮件怎么了？点一下能接上它的那一处。'
  return <>
    {stage === 'read' ? <MailDates back={() => next('email')} action="我读完了，看看怎么拆" />
      : <Result note={tried ? hints[tried] : prompt}>
      <b>The email</b> you {meeting ? 'sent' : choice('sent')} me yesterday {meeting ? <b>says</b> : choice('says')} that{' '}
      <b data-lit={meeting}>the meeting</b> {choice('planned')} for Friday {choice('has been canceled')}.
    </Result>}
    <details className={s.translation}>
      <summary>有几个词不认识？</summary>
      email 邮件，sent 发给，says 说，meeting 会议，planned 安排，canceled 取消。
    </details>
    {stage !== 'read' && <button type="button" onClick={() => next(meeting ? 'email' : 'read')}>退一步</button>}
  </>
}

const mailDetails = [
  ['谁发的', '你昨天发给我的。发给谁？me。发了什么？the email。'],
  ['哪场会', '原定周五开的那场。把 planned for Friday 还原成 that was planned for Friday。'],
  ['谁取消的', '邮件没说。就像 My fish was eaten. 只讲鱼的下落，这里只说会取消了。'],
]

function MailDates({ back, action }: { back: () => void; action: string }) {
  const [canceled, setCanceled] = useState(false)
  const [date, choose] = useState(-1)
  const feedback = canceled ? [
    { part: 'sent', note: '昨天发的是邮件。还记得那条鱼吗？昨天买的，未必是昨天吃的。' },
    { part: 'planned', note: '周五是原定开会的日子。哪天决定取消，句子里写了吗？' },
    { part: 'canceled', note: '昨天买的鱼，未必是昨天吃的。昨天发的邮件，也没说会究竟是哪天取消的。' },
  ] : [
    { part: 'sent', note: 'yesterday 跟着 sent。昨天发的邮件里，说的是哪天的会？' },
    { part: 'planned', note: 'planned for Friday，周五是原定开会的日子。' },
    { part: 'planned', note: '找找 planned for 后面跟着哪一天。' },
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
      <button type="button" onClick={switchQuestion}>{canceled ? '再看开会日期' : '那是哪天取消的？'}</button>
      <button type="button" onClick={back}>{action}</button>
    </div>
  </>
}

function MailSummary({ readMessage }: { readMessage: () => void }) {
  const [expanded, expand] = useState(false)
  return <Result note={expanded ? 'It 接住了那封邮件。邮件里说的事呢？' : '和 I know this. 一样短。哪个词里藏着那条消息？点开看看。'}>
    {phrases(expanded ? <b>The email</b> : <button type="button" onClick={() => expand(true)}>It</button>,
      'says', <span className={s.plain}><button type="button" onClick={readMessage}>this</button>.</span>)}
  </Result>
}

const mailSteps = [
  {
    action: '补回去看看',
    content: (focus: number) => <Result note={mailDetails[focus]?.[1] ?? '两头接上了。还记得只差一个 I 的那两条鱼吗？这里的两段话，各能补回什么？'}>
      <b data-lit={focus === -1}>The email</b> <b data-lit={focus === 0}>you sent me yesterday</b>{' '}
      <b data-lit={focus === -1}>says</b> that <b data-lit={focus === -1}>the meeting</b>{' '}
      <b data-lit={focus === 1}>planned for Friday</b> <b data-lit={focus === -1 || focus === 2}>has been canceled</b>.
    </Result>,
  },
  {
    action: '收起邮件和会议的细节',
    content: () => <div className={s.restored}>
      <Result note="谁发的？你。发了什么？把邮件放回去，you sent me the email。跟 I bought 那句一样，只补一个 that。">
        the email <b>that</b> you sent me yesterday
      </Result>
      <Result note="要是只补 that，倒成了会议自己在做安排。跟 bought yesterday 一样，这里能补回 that was。">
        the meeting <b>that was</b> planned for Friday
      </Result>
    </div>,
  },
  {
    action: '看看能缩到多短',
    content: () => <Result note="还记得开头的 it 和 this 吗？想想看，它们各能接住哪一块？">
      The email says that the meeting has been canceled.
    </Result>,
  },
  {
    content: (_focus: number, next: () => void) => <MailSummary readMessage={next} />,
  },
  {
    action: '回原句找日期',
    content: () => <Result note="会议取消了。昨天和周五，说的是同一件事吗？">The meeting <b>has been canceled</b>.</Result>,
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
  if (!current) return <MailDates back={() => go(0)} action="回到邮件" />
  const advance = () => go(step + 1)
  return <>
    <Sentence passage={step}>{current.content(focus, advance)}</Sentence>
    <div className={s.actions}>
      {current.action && <button type="button" onClick={advance}>{current.action}</button>}
      {step > 0 ? <button type="button" onClick={() => go(step - 1)}>退一步</button>
        : <button type="button" onClick={restart}>再找一次主干</button>}
    </div>
    {step === 0 && <Choices label="核对邮件" items={mailDetails.map(row => row[0])} value={focus}
      select={n => inspect(n === focus ? -1 : n)} />}
  </>
}

export function Letter() {
  const [found, setFound] = useState(false)
  if (useContext(lessonMode) === 'read') return <blockquote><p lang="en">{mailText}</p></blockquote>
  return <Example label="读一封邮件">
    {found ? <MailReview restart={() => setFound(false)} /> : <MailSearch onFound={() => setFound(true)} />}
  </Example>
}

export function Train() {
  const [answer, choose] = useState(-1)
  return <details hidden={useContext(lessonMode) === 'read'} data-knowledge-exclude="">
    <summary>还拿不准？先选一句中文试试</summary>
    <Example label="自己读一句">
      <Result note={answer === 1
        ? '还是咱们平时八点坐的那趟车。一个 It 就能指它。明天几点开？把时间接在 It leaves at 后面。'
        : answer === 0 ? '先把 we usually take at eight 收起来。明天七点开车。再放回去，开的是哪趟车？'
          : '朋友还想七点半到车站。你会怎么回他？'}>
        {answer === -1 ? 'The train we usually take at eight will leave at seven tomorrow.' :
          <><b>The train</b> <span>we usually take at eight</span> <b>will leave at seven tomorrow</b>.</>}
      </Result>
      <Choices label="怎么回朋友" items={['放心，七点开的是另一趟。', '得早起了，七点开的就是咱们那趟。']} value={answer} select={choose} />
      {answer !== -1 && <button type="button" onClick={() => choose(-1)}>自己再读一遍</button>}
    </Example>
  </details>
}

export function Recap() {
  return <nav className={s.recap} aria-label="语法回看">
    {['话说完了吗？', '哪一段认出了猫？', '知道事，还是认识猫？', '谁买的鱼？', '直播还是回放？', '朋友问的是谁？'].map((question, i) =>
      <a key={question} href={'#heading-' + (i + 1)}><small>0{i + 1} · {['骨架', '修饰', '从句', '简化', '时态', '语态'][i]}</small>{question}</a>)}
  </nav>
}
