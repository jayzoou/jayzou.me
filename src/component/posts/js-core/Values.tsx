import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

export function Quantity() {
  const [raw, setRaw] = useState('1')
  const number = Number(raw)
  const valid = raw.trim() && Number.isSafeInteger(number) && number >= 1
  return <Lab title="试一试购物车的加减按钮">
    <label>输入框里的数量<input value={raw} onChange={event => setRaw(event.target.value)} /></label>
    <div className="lesson-controls">
      {['1', '2件', ' ', '', '1e2'].map(item => <button key={item} type="button" onClick={() => setRaw(item)}>
        {item === ' ' ? '一个空格' : item || '清空'}
      </button>)}
    </div>
    <Results rows={[
      ['value（字符串）', JSON.stringify(raw)], ['value + 1', JSON.stringify(raw + 1)],
      ['Number(value)', String(number)], ['转成数字后减 1', String(number - 1)],
      ['校验后加 1', !valid ? '请输入正整数' : Number.isSafeInteger(number + 1) ? number + 1 : '超出安全整数范围'],
    ]} />
  </Lab>
}

const copies = ['直接赋值', '只复制数组', '连商品一起复制'] as const
export function CopyCart() {
  const [mode, setMode] = useState<typeof copies[number]>(copies[0])
  const [added, setAdded] = useState(0)
  const cart = [{ quantity: 1 }]
  const backup = mode === copies[0] ? cart : mode === copies[1] ? [...cart] : cart.map(item => ({ ...item }))
  backup[0].quantity += added
  return <Lab title="修改备份，原来的商品会变吗？">
    <Choices label="复制方式" value={mode} options={copies} onChange={setMode} />
    <div className="lesson-controls">
      <button type="button" onClick={() => setAdded(n => n + 1)}>备份里的杯子加一件</button>
      <button type="button" onClick={() => setAdded(0)}>重置数量</button>
    </div>
    <Results rows={[
      ['原购物车', cart[0].quantity + ' 件'], ['备份', backup[0].quantity + ' 件'],
      ['cart === backup', String(cart === backup)], ['cart[0] === backup[0]', String(cart[0] === backup[0])],
    ]} />
  </Lab>
}

const comparisons = [
  ['Boolean([])', () => Boolean([]), '数组是对象 → 在条件判断里为真。'],
  ['[] == 0', () => equal([], 0), '数组先转成空字符串 → 空字符串转成 0 → 0 等于 0。'],
  ['[] == []', () => equal([], []), '两边都是对象 → 比较身份 → 两次创建的数组不同。'],
  ['"2" > "10"', () => '2' > '10', '两边都是字符串 → 先比首字符 → 2 排在 1 后面。'],
] as const

function equal(left: unknown, right: unknown) {
  return left == right
}

export function Predict() {
  const [index, setIndex] = useState(0)
  const [guess, setGuess] = useState<boolean>()
  const [code, evaluate, reason] = comparisons[index]
  const result = evaluate()
  return <Lab title="先猜结果，再看转换过程">
    <p>第 {index + 1} / {comparisons.length} 题 · <code>{code}</code></p>
    <div className="lesson-controls">
      {[true, false].map(answer => <button key={String(answer)} type="button" aria-pressed={guess === answer}
        onClick={() => setGuess(answer)}>{String(answer)}</button>)}
      <button type="button" onClick={() => { setGuess(undefined); setIndex((index + 1) % comparisons.length) }}>
        {index === comparisons.length - 1 ? '回到第一题' : '下一题'}
      </button>
    </div>
    <p role="status">{guess !== undefined && (guess === result ? '猜对了。' : '实际是 ' + result + '。')}{guess !== undefined && reason}</p>
  </Lab>
}
