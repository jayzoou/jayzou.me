import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import { Can } from '../vue/Can'
import { Lab, Pick, Player, Slider } from './Lab'

const tags = ['<section>', '<h2>阿橘汽水</h2>', '<p>¥12</p>', '<button>加一罐</button>', '</section>']
const nodes = ['section', 'h2 · 阿橘汽水', 'p · ¥12', 'button · 加一罐']
export function Parse() {
  const [step, seek] = useState(2)
  const [manual, pause] = useState(0)
  function chooseStep(n: number) {
    pause(i => i + 1)
    seek(n)
  }
  const [css, style] = useState(true)
  const [js, script] = useState(true)
  const [amount, add] = useState(1)
  return <Lab title="把代码读进购物车" kind="解析回放 · 教学快照">
    <div className="br-pair br-code">
      <div><small>HTML · 点行定位</small>{tags.map((tag, i) =>
        <button key={tag} aria-pressed={step === i + 1} onClick={() => chooseStep(i + 1)}>{tag}</button>)}</div>
      <div><small>DOM · 已经创建</small>
        {nodes.slice(0, step).map((node, i) => <div key={node} data-current={i + 1 === step}>{i > 0 && '└ '}{node}</div>)}
      </div>
    </div>
    <Player key={manual} step={step} setStep={seek} end={5} label="解析进度" />
    <div className="br-preview" data-css={css}>
      {step <= 1 && <small>{step ? '只有空的 section' : '等第一段 HTML'}</small>}
      {step >= 2 && <b>阿橘汽水</b>}
      {step >= 3 && <span>¥12</span>}
      {step >= 4 && <button onClick={() => js && add(n => n + 1)} aria-disabled={!js}>加一罐</button>}
    </div>
    <div className="br-row">
      <button aria-pressed={css} onClick={() => style(!css)}>{css ? '关闭 CSS' : '打开 CSS'}</button>
      <button aria-pressed={js} onClick={() => script(!js)}>{js ? '关闭 JavaScript' : '打开 JavaScript'}</button>
      <button onClick={() => { chooseStep(5); add(1) }}>读完 HTML</button>
    </div>
    <div className="br-status" role="status">{step < 4 ? '拖动进度条，看看购买按钮在哪一步出现。' :
      `购物车有 ${amount} 罐。${js ? '按钮已绑定点击事件。' : '按钮还在，但点击不会增加数量。'}`}</div>
  </Lab>
}

export function Cascade() {
  const [orange, enable] = useState(true)
  const [inline, override] = useState(false)
  const [later, reorder] = useState(false)
  const [parent, inherit] = useState(false)
  const [actual, read] = useState('')
  const ref = useRef<HTMLButtonElement>(null)
  const mode = useContext(lessonMode)
  const [clicked, click] = useState(false)
  useLayoutEffect(() => {
    if (!ref.current || mode === 'read') return
    read(getComputedStyle(ref.current).backgroundColor)
  }, [orange, inline, later, mode])
  const rules = [
    ['button', '灰色', !orange && !inline && !later],
    ['.checkout', '杏橙', orange && !inline && !later],
    ['.special', '薄荷', !inline && later],
    ['style 属性', '浅紫', inline],
  ] as const
  return <Lab title="为什么按钮还是橙色？">
    <div className="br-cascade" data-later={later} style={{ color: parent ? '#753418' : '#212835' }}>
      <button ref={ref} className={orange ? 'checkout special' : 'special'}
        style={inline ? { backgroundColor: '#ccb6fc' } : undefined} onClick={() => click(!clicked)}>{clicked ? '已提交' : '去结算'}</button>
      <small>浏览器读到 {actual || '…'}</small>
    </div>
    <div className="br-rules">{[rules[0], rules[later ? 1 : 2], rules[later ? 2 : 1], rules[3]].map(([name, shade, won]) =>
      <div key={name} data-current={won}><span>{name}</span><span>{shade}</span><span>{won ? '生效' :
        (name === '.checkout' && !orange || name === 'style 属性' && !inline) ? '关闭' : '被覆盖'}</span></div>)}</div>
    <div className="br-row">
      <button onClick={() => enable(!orange)}>{orange ? '关闭橙色规则' : '恢复橙色规则'}</button>
      <button onClick={() => reorder(!later)}>交换类的顺序</button>
      <button aria-pressed={inline} onClick={() => override(!inline)}>行内背景</button>
      <button aria-pressed={parent} onClick={() => inherit(!parent)}>改父级字色</button>
    </div>
    <div className="br-status" role="status">{inline ? '行内背景优先。关掉它，下面两条类规则才能决定底色。' :
      !orange ? '橙色规则关闭，.special 比标签选择器更具体。' : '两个类同等优先，样式表里排在后面的赢。'}
      {parent && ' 文字显式继承了父级颜色。'}</div>
  </Lab>
}

export function Layout() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, size] = useState(340)
  const [marked, mark] = useState(true)
  const [measurement, report] = useState('')
  const mode = useContext(lessonMode)
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || mode === 'read') return
    const measure = () => {
      const b = root.getBoundingClientRect()
      const end = root.querySelector('b')?.getBoundingClientRect()
      if (end) report(`实际宽 ${Math.round(b.width)}px · 高 ${Math.round(b.height)}px · 按钮距卡片顶端 ${Math.round(end.top - b.top)}px`)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    measure()
    return () => observer.disconnect()
  }, [mode])
  return <Lab title="结算按钮在哪儿？" kind="本机测量">
    <div className="br-layout">
      <div ref={ref} style={{ width }} data-lined={marked}>
        <div><Can /><span>阿橘青柠味气泡水<br />三罐组合装 · 冰镇更好喝</span></div>
        <b>去结算</b>
      </div>
    </div>
    <Slider label="卡片限宽" min={166} max={360} value={width} change={size} />
    <div className="br-status" role="status">{measurement}</div>
    <button aria-pressed={marked} onClick={() => mark(!marked)}>显示轮廓</button>
    <small>缩窄到文字换行，留意按钮离顶端的距离。宽度受当前屏幕限制。</small>
  </Lab>
}

const hiding = ['显示', 'display: none', 'visibility: hidden', 'opacity: 0'] as const
export function Hide() {
  const [method, choose] = useState<typeof hiding[number]>(hiding[0])
  const [hits, count] = useState(0)
  const hidden = hiding.indexOf(method)
  return <Lab title="B 还在这里吗？">
    <div className="br-goods">
      <span>A</span><button style={{ display: hidden === 1 ? 'none' : undefined, visibility: hidden === 2 ? 'hidden' : 'visible',
        opacity: hidden === 3 ? 0 : 1 }} aria-label="商品 B" onClick={() => count(hits + 1)}>B</button><span>C</span>
    </div>
    <Pick label="隐藏方式" value={method} options={hiding} onPick={v => { choose(v); count(0) }} />
    <div className="br-status" role="status">
      B 仍在 DOM · {hidden === 1 ? '不占位' : '占位'} · {hidden === 1 || hidden === 2 ? '无法点中' : '可点中'} · 命中 {hits} 次
    </div>
    <small>试试点击中间。透明时，按钮还会收到点击。</small>
  </Lab>
}
