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

export function FishStory({ replay = false }: { replay?: boolean }) {
  const [step, setStep] = useState(replay ? 2 : 0)
  const notes = replay ? [
    'sleeping on the sofa 认出哪只猫，while I was out 交代它趁什么时候下了手。',
    '把 this 展开，里面有自己的主语 the cat 和过去式 ate。',
    '最外层只有一件事。我知道这件事。',
  ] : ['单词都认识，读到最后，忘了开头在说什么？', '先放下「哪只猫」和「什么时候」。我知道，猫吃了我的鱼。', '把知道的整件事换成 this。原来外面只有三个词。']
  return <div className={replay ? s.replay : s.hero}>
    {!replay && <Aju />}
    <Result note={notes[step]}>
      I know {step === 2 ? <b>this</b> : <>that the cat {step === 0 && <><span>sleeping on the sofa</span>{' '}</>}<b>ate</b> my fish{step === 0 && <>{' '}<span>while I was out</span></>}</>}.
    </Result>
    <div className={s.actions} data-knowledge-exclude="">
      <button type="button" className={s.primary} onClick={() => setStep((step + (replay ? 2 : 1)) % 3)}>
        {(replay ? ['再收起来', '补回两个细节', '展开 this'] : ['收起两个细节', '再缩成三个词', '展开原句'])[step]} <span aria-hidden="true">↻</span>
      </button>
      {step === 1 && <button type="button" onClick={() => setStep(replay ? 2 : 0)}>退一步</button>}
    </div>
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
  const details = ['只剩 The cat eats fish. 猫、吃、鱼，三者的关系没变。', 'little 和 black 都在描写 cat。哪只猫？那只小黑猫。', 'slowly 跟着 eats。怎么吃？慢慢吃。', 'in the kitchen 交代吃鱼这件事发生的地点。']
  const extra = (i: number, word: string) => <button type="button" aria-pressed={focus === i}
    onClick={() => set(i)}>{word}</button>
  return <Example label="修饰关系">
    <Result note={details[focus]}>
      The {focus > 0 && extra(1, 'little black')} <b data-lit={focus === 1}>cat</b>{' '}
      {focus > 0 && extra(2, 'slowly')} <b data-lit={focus >= 2}>eats</b> fish{focus > 0 && <> {extra(3, 'in the kitchen')}</>}.
    </Result>
    <button type="button" onClick={() => set(focus ? 0 : 1)}>{focus ? '只看骨架' : '放回细节'}</button>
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
  ['知道什么', 'I know', 'something', 'that the cat ate my fish', '整件事作 know 的宾语。名词能站的位置，一句话也能站。'],
  ['哪只猫', 'I found', 'the black cat', 'the cat that ate my fish', '这回找到的是猫。black 在前面描述它，that ate my fish 在后面限定它。'],
  ['什么时候', 'The cat ate my fish', 'yesterday', 'while I was out', '时间从「昨天」变成「我外出的时候」。两种说法都给吃鱼这件事加背景。'],
]
export function Embed() {
  const [i, set] = useState(0)
  const [long, expand] = useState(false)
  const [, base, short, full, note] = clauses[i]
  return <Example label="三种从句">
    <Choices label="要补哪种信息" items={clauses.map(item => item[0])} value={i} select={set} />
    <Result note={long ? note : ['我知道一件事。什么事？', '我找到了那只黑猫。还能怎么认出它？', '猫昨天吃了我的鱼。能把时间说得再具体点吗？'][i]}>
      {base} <b>{long ? full : short}</b>.
    </Result>
    <button type="button" onClick={() => expand(!long)}>{long ? '换回短说法' : '换成一句话'}</button>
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

export function Reduce() {
  const [i, select] = useState(0)
  const [short, set] = useState(false)
  const [start, removed, kept, end, note] = [
    ['The cat', 'that is', 'sleeping on the sofa', 'is Aju', '猫自己睡。sleeping 留下主动、正在发生的画面。'],
    ['The fish', 'that was', 'caught by Dad', 'is gone', '鱼是被爸爸钓上来的。caught 留下了被动关系。'],
    ['After', 'I', short ? 'washing the dishes' : 'washed the dishes', ', the cat ate my fish', short ? '糟了，现在读起来是猫洗完了碗，顺便吃了鱼。要保住原意，请把 I 放回去。' : '我洗碗，猫吃鱼。两个动作的主角不同。'],
  ][i]
  return <Example label="从句简化">
    <Choices label="谁在做事" items={['猫在睡觉', '鱼被钓起', '谁洗了碗']} value={i} select={n => { select(n); set(false) }} />
    <Result note={note}>
      {start} {!short && <b>{removed} </b>}<span>{kept}</span>{i !== 2 && ' '}{end}.
    </Result>
    <button type="button" onClick={() => set(!short)}>{short ? '还原从句' : '试着简化'}</button>
  </Example>
}

const scenes = [
  ['平时', 'eats', '说它的习惯。不管此刻它在干什么，一般现在时都说得通。', 0],
  ['正好十二点', 'is eating', '你正盯着监控。现在是十二点，鱼还没吃完。is 把镜头放在现在，eating 让你看到过程。', 1],
  ['后来讲经过', 'ate', '晚上讲起中午那件事。一般过去时把吃鱼当作过去发生的一件事。', 2],
  ['回看十二点', 'was eating', '晚上回看十二点的录像。那一刻它正在吃，is 换成 was，过程还在。', 1],
  ['眼下的结果', 'has eaten', '现在是十二点十分。你端着空盘子，强调鱼已经被它吃了，眼下没得吃。', 3],
  ['在我到家前', 'had eaten', '晚上回忆。以十二点十分到家为界，在那之前它就把鱼吃了。过去的参照点要用 had。', 3],
] as const
export function Time() {
  const [i, set] = useState(1)
  const [expanded, explain] = useState(false)
  const [, verb, note, point] = scenes[i]
  const parts = [
    ['eats 是 eat 的第三人称单数形式。主语是一只猫，用一般现在时说习惯。'],
    ['is 把观察点放在现在。', 'eating 是 eat 的 -ing 形式，把正在吃的过程展示出来。'],
    ['ate 是 eat 的过去式。只说过去发生的事，不需要额外的助动词。'],
    ['was 把观察点移到过去。', 'eating 没变，还是观察那一刻正在发生的事。'],
    ['has 是 have 的第三人称单数形式，从现在往回看。', 'eaten 是 eat 的过去分词。和 has 合起来才是现在完成式。'],
    ['had 把参照点放到过去。', 'eaten 和 had 合起来，表示鱼在我到家之前就已经被吃掉了。'],
  ][i]
  return <Example label="吃鱼时间线">
    <div className={s.track} aria-hidden="true">
      {['开吃', '吃到一半', '吃完', '我到家'].map((moment, n) =>
        <div key={moment} data-lit={i > 0 && n === point}>
          {['11:58', '12:00', '12:02', '12:10'][n]}<i />{moment}
        </div>)}
    </div>
    <Result note={note}>
      The cat <button type="button" aria-expanded={expanded} aria-label={'拆开 ' + verb}
        onClick={() => explain(!expanded)}>{verb}</button> {i === 0 ? 'fish every day' : 'my fish'}{i === 3 && ' at noon'}{i === 5 && ' before I got home'}.
    </Result>
    {expanded && <div className={s.parts}>{verb.split(' ').map((word, j) =>
      <div key={word}><b lang="en">{word}</b>{parts[j]}</div>)}</div>}
    <Choices label="换一个观察时间" items={scenes.map(row => row[0])} value={i} select={n => { set(n); explain(false) }} />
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
