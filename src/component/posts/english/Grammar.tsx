import { useState, type ReactNode } from 'react'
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
  return <section className={s.example} aria-label={label} data-knowledge-exclude="">
    {children}
  </section>
}

function Result({ children, note }: { children: ReactNode; note: string }) {
  return <div aria-live="polite" aria-atomic="true">
    <div className={s.sentence} lang="en">{children}</div>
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
    <div className={s.actions} data-knowledge-exclude="">
      <button type="button" className={primary ? s.primary : undefined} onClick={() => setStep((step + 1) % steps.length)}>
        {action}{primary && <span aria-hidden="true"> ↻</span>}
      </button>
      {step > 0 && <button type="button" onClick={() => setStep(step - 1)}>退一步</button>}
    </div>
  </>
}

const story = <>I know that the cat <span>sleeping on the sofa</span> <b>ate</b> my fish <span>while I was out</span>.</>
const core = <>I know that the cat <b>ate</b> my fish.</>
const start = <>I know <b>this</b>.</>

export function FishStory({ replay = false }: { replay?: boolean }) {
  if (replay) return <section className={s.replay} aria-label="搭回开头的长句">
    <Steps primary steps={[
      { sentence: start, note: '知道什么？把 The cat ate my fish. 放到 this 的位置。', action: '展开 this' },
      { sentence: core, note: '哪只猫？The cat is sleeping on the sofa. 两句话里说的是同一只猫。', action: '认出哪只猫' },
      { sentence: <>I know that the cat <b>that is</b> <span>sleeping on the sofa</span> ate my fish.</>,
        note: '第一个 that 接着我知道的事。第二个 that 指那只猫，跟它一起的 is 在哪儿？', action: '收起 that is' },
      { sentence: <>I know that the cat <span>sleeping on the sofa</span> <b>ate</b> my fish.</>,
        note: '现在睡在沙发上，吃鱼却是先前的事。还有一句 I was out. 该跟着哪个动作？', action: '补上吃鱼的时间' },
      { sentence: story, note: '趁我出门，阿橘吃了鱼。等我回来，它已经在沙发上睡着了。', action: '再搭一次' },
    ]} />
  </section>
  return <div className={s.hero}>
    <Aju />
    <Steps primary steps={[
      { sentence: story, note: '单词都认识，读到最后，忘了开头在说什么？', action: '收起两个细节' },
      { sentence: core, note: '先放下「哪只猫」和「什么时候」。我知道，猫吃了我的鱼。', action: '再缩成三个词' },
      { sentence: start, note: '把知道的整件事换成 this。原来外面只有三个词。', action: '展开原句' },
    ]} />
  </div>
}

const patterns = [
  { verb: 'sleeps', rest: [], hint: '猫睡着了。谁，做什么。话已经说完了。' },
  { verb: 'is', rest: [['hungry', '什么状态 · 表语']], hint: '猫饿了。hungry 说的还是猫，is 把它们连起来。' },
  { verb: 'eats', rest: [['fish', '吃什么 · 宾语']], hint: '猫吃鱼。fish 是吃这个动作的对象。' },
  { verb: 'gives', rest: [['me', '给谁 · 间接宾语'], ['a gift', '给什么 · 直接宾语']], hint: '猫给我一份礼物。我收到礼物，我和礼物是两回事。' },
  { verb: 'makes', rest: [['me', '让谁 · 宾语'], ['happy', '变怎样 · 宾补']], hint: '猫让我开心。happy 说的正是我，可以拆出 I am happy。' },
]

export function Skeleton() {
  const [index, select] = useState(0)
  const { verb, rest, hint } = patterns[index]
  return <Example label="五种句型">
    <Choices label="换一个动词" items={patterns.map(item => item.verb)} value={index} select={select} />
    <div aria-live="polite" aria-atomic="true">
      <div className={s.slots} key={verb}>
        {[['The cat', '谁 · 主语'], [verb, index === 1 ? '连接 · 系动词' : '做什么 · 动词'], ...rest].map(([word, role]) =>
          <div key={word}>
            <div lang="en">{word}</div>
            <small>{role.split(' · ').map(part => <span key={part}>{part}</span>)}</small>
          </div>)}
      </div>
      <div className={s.note}>{hint}</div>
    </div>
  </Example>
}

export function Grow() {
  const [focus, set] = useState(1)
  const [long, expand] = useState(false)
  const details = ['只剩 The cat eats fish. 猫、吃、鱼，三者的关系没变。', 'little 和 black 都在描写 cat。哪只猫？那只小黑猫。', 'slowly 跟着 eats。怎么吃？慢慢吃。', 'in the kitchen 交代吃鱼这件事发生的地点。']
  const extra = (i: number, word: string) => <button type="button" aria-pressed={focus === i}
    onClick={() => set(i)}>{word}</button>
  return <Example label="修饰关系">
    {long ? <Result note="哪只小黑猫？刚才在沙发上睡觉的那只。把 found 后面这一大串换成 it，骨架就出来了。">
      I found the little black <b>cat</b> <span>that was sleeping on the sofa</span>.
    </Result> : <Result note={details[focus]}>
      The {focus > 0 && extra(1, 'little black')} <b data-lit={focus === 1}>cat</b>{' '}
      {focus > 0 && extra(2, 'slowly')} <b data-lit={focus >= 2}>eats</b> fish{focus > 0 && <> {extra(3, 'in the kitchen')}</>}.
    </Result>}
    <div className={s.actions}>
      {!long && <button type="button" onClick={() => set(focus ? 0 : 1)}>{focus ? '只看骨架' : '放回细节'}</button>}
      <button type="button" onClick={() => expand(!long)}>{long ? '回到吃鱼那句' : '哪只小黑猫'}</button>
    </div>
  </Example>
}

export function Only() {
  const [first, set] = useState(true)
  return <Example label="移动 only">
    <Result note={first ? '只有约翰爱玛丽。别人都不爱她。' : '约翰只爱玛丽。他不爱别人。'}>
      {first && <b>Only </b>}John loves {!first && <b>only </b>}Mary.
    </Result>
    <button type="button" onClick={() => set(!first)}>把 only 移到 {first ? 'Mary' : 'John'} 前面</button>
  </Example>
}

const clauses = [
  {
    label: '知道什么', base: 'I know', short: 'something', full: 'that the cat ate my fish',
    prompt: '我知道一件事。什么事？', note: '整件事作 know 的宾语。名词能站的位置，一句话也能站。',
    first: 'I know something.', second: 'The cat ate my fish.', hint: '第二句说的就是 something，用 that 把这件事放进去。',
  },
  {
    label: '哪只猫', base: 'I found', short: 'the black cat', full: 'the cat that ate my fish',
    prompt: '我找到了那只黑猫。还能怎么认出它？', note: '这回找到的是猫。black 在前面描述它，that ate my fish 在后面限定它。',
    first: 'I found the cat.', second: 'The cat ate my fish.', hint: '第二句又说到了同一只猫，换成 that，跟在第一句的 cat 后面。',
  },
  {
    label: '什么时候', base: 'The cat ate my fish', short: 'yesterday', full: 'while I was out',
    prompt: '猫昨天吃了我的鱼。能把时间说得再具体点吗？', note: '时间从「昨天」变成「我外出的时候」。两种说法都给吃鱼这件事加背景。',
    first: 'The cat ate my fish.', second: 'I was out.', hint: '我出门的那段时间，猫吃了鱼。用 while 把时间交代清楚。',
  },
]

export function Embed() {
  const [i, set] = useState(0)
  const [mode, show] = useState<'short' | 'full' | 'split'>('short')
  const { base, short, full, prompt, note, first, second, hint } = clauses[i]
  return <Example label="三种从句">
    <Choices label="要补哪种信息" items={clauses.map(item => item.label)} value={i} select={set} />
    <Result note={mode === 'split' ? hint : mode === 'full' ? note : prompt}>
      {mode === 'split' ? <>{first} <span>{second}</span></> : <>{base} <b>{mode === 'full' ? full : short}</b>.</>}
    </Result>
    <div className={s.actions}>
      {mode !== 'split' && <button type="button" onClick={() => show(mode === 'full' ? 'short' : 'full')}>{mode === 'full' ? '换回短说法' : '换成一句话'}</button>}
      {mode !== 'short' && <button type="button" onClick={() => show(mode === 'split' ? 'full' : 'split')}>{mode === 'split' ? '重新接起来' : '拆成两句话'}</button>}
    </div>
  </Example>
}

const questions = [
  {
    label: '告诉你一件事', original: <>The cat <b>ate</b> my fish.</>,
    joined: <>I know <span>that</span> the cat <b>ate</b> my fish.</>,
    note: '我知道这件事。用 that 接上去，原来那句话的顺序一点也没动。',
  },
  {
    label: '到底吃没吃', original: <><b>Did</b> the cat <b>eat</b> my fish?</>,
    joined: <>I wonder <span>whether</span> the cat <b>ate</b> my fish.</>,
    note: '吃了，还是没吃？用 whether 接起来。原来的 did 和 eat 变回了 ate。',
  },
  {
    label: '藏在哪儿', original: <><span>Where</span> <b>did</b> the cat <b>hide</b> my fish?</>,
    joined: <>I wonder <span>where</span> the cat <b>hid</b> my fish.</>,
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

export function Relative() {
  const [i, select] = useState(0)
  return <Example label="两句话里的猫和鱼">
    <Choices label="说的是谁" items={['吃鱼的猫', '我买的鱼']} value={i} select={select} />
    <Steps key={i} steps={i === 0 ? [
      { sentence: <>I found the cat. The cat ate my fish.</>, note: '我找到了那只猫。哪只？第二句话里就有它。', action: '找出同一只猫' },
      { sentence: <>I found <span>the cat</span>. <b>The cat</b> ate my fish.</>, note: '第二句是谁吃鱼？把作主语的 The cat 换成 that。', action: '合成一句' },
      { sentence: <>I found <span>the cat</span> <b>that</b> ate my fish.</>, note: 'that 替猫作 ate 的主语。在这里直接去掉它，吃鱼的主语就没了。', action: '拆成两句' },
    ] : [
      { sentence: <>The fish was expensive. I bought the fish yesterday.</>, note: '这条鱼可贵了。哪条？我昨天买的那条。', action: '找出同一条鱼' },
      { sentence: <><span>The fish</span> was expensive. I bought <b>the fish</b> yesterday.</>, note: '我买了什么？把 bought 后面的 the fish 换成 that，提到 I 前面。', action: '合成一句' },
      { sentence: <><span>The fish</span> <b>that</b> I bought yesterday was expensive.</>, note: '先读 The fish was expensive. 中间那一段帮你认出是哪条鱼。试试只拿掉 that。', action: '省掉 that' },
      { sentence: <><span>The fish</span> <b>I bought yesterday</b> was expensive.</>, note: '买鱼的 I 还在。往 bought 后面放回那条鱼，正好是 I bought the fish yesterday.', action: '拆成两句' },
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
    <Result note={note}><b>{before}</b> <span>when Aju fell asleep</span>.</Result>
    <Choices label="换个开头" items={['我知道', '我记得那一刻', '我正在洗碗']} value={i} select={select} />
  </Example>
}

export function That() {
  const [noun, move] = useState(false)
  const [hidden, hide] = useState(false)
  const that = !hidden && <b key={String(noun)}>that </b>
  return <Example label="移动 that">
    <Result note={noun
      ? hidden ? '读法变了！现在是「我知道猫吃了我的鱼」，不再是「我认识那只猫」。' : '我认识那只吃了我的鱼的猫。that 在里面当主语，指的就是 the cat。'
      : hidden ? '意思没变。the cat ate my fish 自己就有主语和动词。' : '我知道猫吃了我的鱼。that 后面整件事，回答「知道什么」。'}>
      I know {!noun && that}<span data-lit={noun && !hidden}>the cat</span> {noun && that}ate my fish.
    </Result>
    <div className={s.actions}>
      <button type="button" onClick={() => { move(!noun); hide(false) }}>把 that 移到 {noun ? 'know' : 'cat'} 后</button>
      <button type="button" onClick={() => hide(!hidden)}>{hidden ? '放回 that' : '拿掉 that'}</button>
    </div>
  </Example>
}

const reductions = [
  {
    label: '猫在睡觉', start: 'The cat', full: 'that is sleeping', short: 'sleeping', end: ' on the sofa is Aju.',
    before: '两个 is，一个跟着 sleeping，一个连着 Aju。哪一个能跟 that 一起收起来？',
    after: '猫自己睡。留下 sleeping on the sofa，还是认得出哪只猫。',
  },
  {
    label: '鱼被钓起', start: 'The fish', full: 'that was caught', short: 'caught', end: ' by Dad is gone.',
    before: '爸爸钓的鱼不见了。要是拿掉 that was，还看得出谁钓了谁吗？',
    after: '鱼是被爸爸钓上来的。caught 留下了被动关系。',
  },
  {
    label: '我藏鱼', start: "I don't know where", full: 'I should hide', short: 'to hide', end: ' the fish.',
    before: '我拿着鱼，正琢磨自己该往哪儿藏。两个 I 都指我。',
    after: '换成 where to hide，还是我来藏，烦恼也还是那个烦恼。',
  },
  {
    label: '阿橘藏鱼', start: "I don't know where", full: 'Aju will hide', short: 'to hide', end: ' the fish.',
    before: '这回鱼在阿橘嘴里。我不知道它会往哪儿藏。',
    after: '意思变了。现在听起来是我在想该把鱼藏在哪儿。要让阿橘来藏，得把它写回来。',
  },
  {
    label: '洗完出门', start: 'After', full: 'I washed', short: 'washing', end: ' the dishes, I went out.',
    before: '我洗碗，我出门。前面那个 I 不写，还能找得到吗？',
    after: '顺着逗号往后看，主语是 I。洗完碗出门的还是我。',
  },
  {
    label: '谁洗了碗', start: 'After', full: 'I washed', short: 'washing', end: ' the dishes, the cat ate my fish.',
    before: '我洗碗，猫吃鱼。两个动作的主角不同。',
    after: '糟了，现在读起来是猫洗完了碗，顺便吃了鱼。要保住原意，请把 I 放回去。',
  },
]

export function Reduce() {
  const [i, select] = useState(0)
  const [short, set] = useState(false)
  const item = reductions[i]
  return <Example label="从句简化">
    <Choices label="谁在做事" items={reductions.map(row => row.label)} value={i} select={n => { select(n); set(false) }} />
    <Result note={short ? item.after : item.before}>
      {item.start} {short ? <span>{item.short}</span> : <b>{item.full}</b>}{item.end}
    </Result>
    <button type="button" onClick={() => set(!short)}>{short ? '还原从句' : '试着简化'}</button>
  </Example>
}

const scenes = [
  {
    label: '平时', point: null, end: 'fish every day', note: '说它的习惯。不管此刻它在干什么，一般现在时都说得通。',
    parts: [['eats', 'eats 是 eat 的第三人称单数形式。主语是一只猫，用一般现在时说习惯。']],
  },
  {
    label: '正好十二点', point: 1, end: 'my fish', note: '你正盯着监控。现在是十二点，鱼还没吃完。is 把镜头放在现在，eating 让你看到过程。',
    parts: [['is', 'is 把观察点放在现在。'], ['eating', 'eating 是 eat 的 -ing 形式，把正在吃的过程展示出来。']],
  },
  {
    label: '后来讲经过', point: 2, end: 'my fish', note: '晚上讲起中午那件事。一般过去时把吃鱼当作过去发生的一件事。',
    parts: [['ate', 'ate 是 eat 的过去式。只说过去发生的事，不需要额外的助动词。']],
  },
  {
    label: '回看十二点', point: 1, end: 'my fish at noon', note: '晚上回看十二点的录像。那一刻它正在吃，is 换成 was，过程还在。',
    parts: [['was', 'was 把观察点移到过去。'], ['eating', 'eating 没变，还是观察那一刻正在发生的事。']],
  },
  {
    label: '眼下的结果', point: 3, end: 'my fish', note: '现在是十二点十分。你端着空盘子，强调鱼已经被它吃了，眼下没得吃。',
    parts: [['has', 'has 是 have 的第三人称单数形式，从现在往回看。'], ['eaten', 'eaten 是 eat 的过去分词。和 has 合起来才是现在完成式。']],
  },
  {
    label: '在我到家前', point: 3, end: 'my fish before I got home', note: '晚上回忆。以十二点十分到家为界，在那之前它就把鱼吃了。过去的参照点要用 had。',
    parts: [['had', 'had 把参照点放到过去。'], ['eaten', 'eaten 和 had 合起来，表示鱼在我到家之前就已经被吃掉了。']],
  },
  {
    label: '已经吃了两分钟', point: 1, end: 'for two minutes', note: '现在正好十二点。从十一点五十八分吃到现在，阿橘还没停。',
    parts: [['has', '从现在往回数两分钟。'], ['been', 'be 跟在 has 后面，用过去分词 been。'], ['eating', '和前面的 be 一起，让你看见吃鱼的过程。']],
  },
  {
    label: '回看这两分钟', point: 1, end: 'for two minutes by noon', note: '晚上回看录像。到中午十二点那一刻，阿橘已经吃了两分钟。',
    parts: [['had', '站在过去的十二点往回数。'], ['been', 'be 跟在 had 后面，还是 been。'], ['eating', '镜头里的阿橘还在吃。']],
  },
] as const

export function Time() {
  const [i, set] = useState(1)
  const [expanded, explain] = useState(false)
  const { parts, end, note, point } = scenes[i]
  const verb = parts.map(([word]) => word).join(' ')
  return <Example label="吃鱼时间线">
    <div className={s.track} aria-hidden="true">
      {['开吃', '吃到一半', '吃完', '我到家'].map((moment, n) =>
        <div key={moment} data-lit={n === point}>
          {['11:58', '12:00', '12:02', '12:10'][n]}<i />{moment}
        </div>)}
    </div>
    <Result note={note}>
      The cat <button type="button" aria-expanded={expanded} aria-label={'拆开 ' + verb}
        onClick={() => explain(!expanded)}>{verb}</button> {end}.
    </Result>
    {expanded && <div className={s.parts}>{parts.map(([word, detail]) =>
      <div key={word}><b lang="en">{word}</b>{detail}</div>)}</div>}
    <Choices label="换一个观察时间" items={scenes.map(row => row.label)} value={i} select={n => { set(n); explain(false) }} />
  </Example>
}

const voices = [
  ['过去发生', 'ate', 'was', 'was 交代过去，be 的形式加 eaten 表示鱼被吃了。'],
  ['正在发生', 'is eating', 'is being', 'is being 表示正在经历这个动作。being 是 be 的 -ing 形式，和 eaten 一起构成被动。'],
  ['已经发生', 'has eaten', 'has been', 'has been 保留了完成式。been 是 be 的过去分词，和 eaten 一起构成被动。'],
]
export function Voice() {
  const [i, set] = useState(0)
  const [passive, swap] = useState(false)
  const [agent, show] = useState(true)
  const [, active, aux, note] = voices[i]
  return <Example label="主动和被动">
    <Choices label="保留时间信息" items={voices.map(row => row[0])} value={i} select={set} />
    <Result note={passive ? note : '从猫说起。猫做了什么？试试把鱼放在句首，事情发生的时间保持不变。'}>
      {passive ? <><span>My fish</span> <b>{aux}</b> eaten{agent && ' by the cat'}.</>
        : <>The cat <b>{active}</b> <span>my fish</span>.</>}
    </Result>
    <div className={s.actions}>
      <button type="button" onClick={() => swap(!passive)}>{passive ? '从猫说起' : '从鱼说起'}</button>
      {passive && <button type="button" onClick={() => show(!agent)}>{agent ? '隐去吃鱼的猫' : '补回 by the cat'}</button>}
    </div>
  </Example>
}

const mail = [
  ['找主干', '先看 The email says …。邮件说了一件事，that 后面才是消息本身。'],
  ['谁发的', '你昨天发给我的。把 the email 填回 you sent me 后面，得到 you sent me the email。'],
  ['哪场会', '原定周五的会。planned for Friday 可以还原为 that was planned for Friday。'],
  ['谁取消的', '邮件没说。has been canceled 只告诉我们会议已被取消，目前的安排变了。'],
  ['何时取消', '也没说。yesterday 跟着 sent，Friday 跟着 planned。两处时间都不属于 canceled。'],
]
export function Letter() {
  const [i, set] = useState(-1)
  const mark = (word: string, ...ids: number[]) => <b data-lit={ids.includes(i)}>{word}</b>
  return <Example label="读一封邮件">
    <Result note={mail[i]?.[1] ?? '先自己读一次。哪场会取消了？邮件告诉了你取消的时间吗？'}>
      {mark('The email', 0)} {mark('you sent me', 1)} {mark('yesterday', 1, 4)} {mark('says', 0)} that
      the meeting {mark('planned for', 2)} {mark('Friday', 2, 4)} {mark('has been canceled', 3)}.
    </Result>
    <Choices label="核对邮件" items={mail.map(row => row[0])} value={i} select={n => set(n === i ? -1 : n)} />
  </Example>
}

export function Recap() {
  return <nav className={s.recap} aria-label="语法回看">
    {['动词需要谁？', '细节在说谁？', '整句放在哪？', '省掉的是谁？', '站在哪一刻？', '从谁说起？'].map((question, i) =>
      <a key={question} href={'#heading-' + (i + 1)}><small>0{i + 1} · {['骨架', '修饰', '从句', '简化', '时态', '语态'][i]}</small>{question}</a>)}
  </nav>
}
