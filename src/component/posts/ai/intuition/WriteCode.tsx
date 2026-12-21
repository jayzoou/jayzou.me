import { useLayoutEffect, useRef, useState } from 'react'
import { revisions, type ShippingProgram } from '../../../../lib/lab/shipping'
import { TestOrders } from './Delivery'
import { Experiment } from '../../js-core/Reading'
import s from './Intuition.module.css'

const names = ['门槛', '免邮金额'] as const
const hints = [
  '先按身份选一个数，起个名字。下一行，金额满什么就能免配送费？',
  '金额够了，配送费就是 0。冰袋钱跟着免吗？',
  '有冷冻鲜鱼才收 5 元。最后，配送费还要加上什么？',
  '四行写完了。拿猫粮和鲜鱼各试试，哪张小票会出错？',
]

export function WriteCode() {
  return <Experiment><Program /></Experiment>
}

function Program() {
  const [step, go] = useState(0)
  const [code, switchView] = useState(false)
  const [name, rename] = useState<ShippingProgram['name']>('门槛')
  const [compareWith, compare] = useState<ShippingProgram['compareWith']>('variable')
  const [add, plus] = useState<ShippingProgram['add']>('冷链费')
  const [attempt, select] = useState('')
  const [version, revise] = useState(0)
  const [bug, breakCode] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const moved = useRef(false)
  const receipts = useRef<HTMLDivElement>(null)
  const testing = step === 5
  const rule = revisions[version]
  const strict = bug ? !rule.strict : rule.strict
  const term = strict ? '超过' : '满'
  const limit = compareWith === 'variable' ? name : compareWith
  const program: ShippingProgram = { name, compareWith, add, limits: [rule.member, 30], cold: rule.cold, strict }
  const lines = code ? [
    'const ' + name + ' = 是会员 ? ' + rule.member + ' : 30',
    'const 配送费 = 金额 ' + (strict ? '>' : '>=') + ' ' + limit + ' ? 0 : 6',
    'const 冷链费 = 有冷冻鲜鱼 ? ' + rule.cold + ' : 0',
    'return 配送费 + ' + add,
  ] : [
    name + ' = 会员用 ' + rule.member + '，其他人用 30',
    '配送费 = 金额' + term + ' ' + limit + ' 收 0，否则 6',
    '冷链费 = 有冷冻鲜鱼收 ' + rule.cold + '，否则收 0',
    '运费合计 = 配送费 + ' + add,
  ]
  const changed = bug ? 2 : rule.line
  const mismatched = step === 1 && names.some(n => n === attempt && n !== name)
  const feedback = mismatched ? '第一行起的名字是「' + name + '」。这里要跟它叫同一个名字。' :
    attempt === '20' ? '普通顾客只买了 20 元，也能免吗？' :
    attempt === '30' ? '芝麻是会员，20 元就够了。' :
    attempt === '5' ? '买猫粮也要多付 5 元吗？' : '金额是商品的钱。这里只算运费。'

  // Keep the newly written line and the next decision together on short screens.
  useLayoutEffect(() => {
    const node = step === 5 ? receipts.current : panel.current
    if (!node || !moved.current) return
    const { top, bottom } = node.getBoundingClientRect()
    if (top < 0 || (bottom > innerHeight && top > 64)) {
      node.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
  }, [step])

  function move(to: number) {
    moved.current = true
    go(to)
    select('')
    revise(0)
    breakCode(false)
    if (to < 2) compare('variable')
    if (to < 4) plus('冷链费')
    if (to === 0) {
      rename('门槛')
      switchView(false)
    }
  }

  function finishLine(answer: string) {
    if (step === 1) compare(answer === '20' ? 20 : answer === '30' ? 30 : 'variable')
    if (step === 3) plus(answer === '5' || answer === '金额' ? answer : '冷链费')
    move(step + 1)
  }

  return <section ref={panel} className={'lesson-panel ' + s.lab + ' ' + s.writer} aria-label="一起补完运费程序">
    <div className={s.header}><b>{testing ? '改店规，哪行变了？' : '从一句店规写起'}</b><small>手写示例 · 本机试算</small></div>
    {testing && <small>会员{rule.strict ? '超过' : '满'} {rule.member}，普通顾客{rule.strict ? '超过' : '满'} 30 免配送费，冷链另收 {rule.cold} 元。</small>}
    {testing && <div className={s.versions} role="group" aria-label="修改店规">
      {revisions.map((v, i) => <button key={v.label} type="button" aria-pressed={version === i}
        onClick={() => { revise(i); breakCode(false) }}>{v.label}</button>)}
    </div>}
    {step > 0 && !testing && <div className={s.rules}>
      <span data-active={testing ? rule.line === 1 : step < 2}>会员{rule.strict ? '超过' : '满'} {rule.member} 元，其他人{rule.strict ? '超过' : '满'} 30 元，</span>
      <span data-active={testing ? rule.line === 2 : step === 2}>免配送费，否则收 6 元。</span>
      <span data-active={testing ? rule.line === 3 : step === 3}>冷冻鲜鱼另收 {rule.cold} 元，谁也不免。</span>
    </div>}
    {step > 0 && <div className={s.header}>
      <button type="button" className={s.quiet} onClick={() => switchView(!code)}>{code ? '看中文' : '看 JavaScript'}</button>
      <button type="button" className={s.quiet} onClick={() => {
        rename(name === names[0] ? names[1] : names[0])
        select('')
      }}>改名叫「{name === names[0] ? names[1] : names[0]}」</button>
    </div>}
    {step > 0 && <div className={s.program} aria-live="polite">
      {lines.slice(0, step).map((line, i) => <div key={i} aria-current={i + 1 === (testing ? changed : step) ? 'step' : undefined}>
        <small>{i + 1}</small><span>{line}</span>
      </div>)}
    </div>}
    {testing ? <>
      <div className={s.note} role="status">{bug ? '店规没动，第 2 行的比较条件变了。找张刚好够门槛的小票。' :
        rule.line ? '对照原店规，第 ' + rule.line + ' 行变了。四张订单已重算。' :
          '改店规时，程序和应收一起变。也可以只写错程序。'}</div>
      <button type="button" aria-pressed={bug} onClick={() => breakCode(!bug)}>
        {bug ? '还原第 2 行' : '只把程序里的「' + term + '」写成「' + (strict ? '满' : '超过') + '」'}
      </button>
      <div className={s.orderView} ref={receipts}>
        <TestOrders key={version + '-' + bug} program={program} totals={rule.totals} />
      </div>
    </> : <>
      {step > 0 && <div role="status">{attempt ? feedback : hints[step - 1]}</div>}
      {step === 1 || step === 3 ? <>
        <div className={s.row} role="group" aria-label="补上这一行">
          {(step === 1 ? ['20', '30', ...names] : ['金额', '冷链费', '5']).map(choice =>
            <button type="button" key={choice} aria-pressed={attempt === choice} onClick={() =>
              choice === (step === 1 ? name : '冷链费') ? finishLine(choice) : select(choice)}>{choice}</button>)}
        </div>
        {attempt && !mismatched && <button type="button" onClick={() => finishLine(attempt)}>先照「{attempt}」写，等会儿测试</button>}
      </> : <button type="button" className={s.primary} onClick={() => move(step + 1)}>
        {step === 0 ? '写第一行' : step === 2 ? '另算冷链费' : '拿四张订单试试'}
      </button>}
    </>}
    <div className={s.row}>
      {step > 0 && <button type="button" onClick={() => move(Math.min(step, 4) - 1)}>退一行</button>}
      {step > 0 && <button type="button" className={s.quiet} onClick={() => move(0)}>从头写</button>}
      {step < 4 && <button type="button" className={s.quiet} onClick={() => {
        compare('variable')
        plus('冷链费')
        move(5)
      }}>直接看完整示例和小票</button>}
    </div>
  </section>
}
