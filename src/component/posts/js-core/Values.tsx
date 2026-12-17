import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

export function Quantity() {
  const [raw, setRaw] = useState('1')
  const number = Number(raw)
  const valid = raw.trim() && Number.isSafeInteger(number) && number >= 1
  const [convert, setConvert] = useState(false)
  return <Lab title="多点一个赞，结果是 2 还是 11？">
    <div className="js-between">
      <label>初始赞数 <input value={raw} inputMode="numeric" onChange={event => setRaw(event.target.value)} /></label>
      <button className="js-link" onClick={() => { setRaw('1'); setConvert(false) }}>重置</button>
    </div>
    <Choices label="读取方式" options={['输入框的值', '转成数字'] as const} value={convert ? '转成数字' : '输入框的值'} onChange={v => setConvert(v === '转成数字')} />
    <div className="js-formula" role="status">{convert ? String(number) : JSON.stringify(raw)} + 1 = <b>{convert ? String(number + 1) : JSON.stringify(raw + 1)}</b></div>
    <p>{convert ? '两个数相加。' : '输入框给的是字符串，加号把两段文字拼了起来。'}</p>
    <details><summary>试试空值和非法输入</summary>
      <div className="lesson-controls">
        {['1', '2件', ' ', '', '1e2'].map(item => <button key={item} type="button" onClick={() => setRaw(item)}>
          {item === ' ' ? '一个空格' : item || '清空'}
        </button>)}
      </div>
      <Results rows={[['Number(value)', String(number)], ['校验后加 1', valid ? Number.isSafeInteger(number + 1) ? number + 1 : '超出安全整数范围' : '请输入正整数']]} />
    </details>
  </Lab>
}

const copies = ['直接赋值', '只复制外层', '连统计一起复制'] as const

export function CopyArticle() {
  const [mode, setMode] = useState<typeof copies[number]>('直接赋值')
  const [added, setAdded] = useState(0)
  const post = { stats: { count: 1 } }
  const backup = mode === copies[0] ? post : mode === copies[1] ? { ...post } : { stats: { ...post.stats } }
  backup.stats.count += added
  return <Lab title="修改备份，原文也会变吗？">
    <Choices label="复制方式" value={mode} options={copies} onChange={setMode} />
    <div className="js-source">{['backup = post', 'backup = { ...post }', 'backup = { stats: { ...post.stats } }'][copies.indexOf(mode)]}</div>
    <div className="js-path"><span>原文<b>{post.stats.count} 赞</b></span>
      <small>{post.stats === backup.stats ? '↖ 共享统计 ↗' : '各有一份'}</small><span>备份<b>{backup.stats.count} 赞</b></span></div>
    <div className="lesson-controls"><button onClick={() => setAdded(n => n + 1)}>给备份点赞</button><button onClick={() => setAdded(0)}>重置</button></div>
    <Results rows={[['post === backup', String(post === backup)], ['post.stats === backup.stats', String(post.stats === backup.stats)]]} />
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
