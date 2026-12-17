import { useState } from 'react'
import { Choices, Lab } from './Reading'

const positions = ['外层', '阅读页面内'] as const
const declarations = ['不声明', 'var', 'let', 'const'] as const

export function Lookup() {
  const [defined, setDefined] = useState<typeof positions[number]>('外层')
  const [called, setCalled] = useState<typeof positions[number]>('阅读页面内')
  const current = 'A'
  const getTitle = () => current
  function read() {
    const current = 'B'
    const inside = () => current
    return defined === '外层' ? getTitle() : inside()
  }
  const inaccessible = defined !== '外层' && called === '外层'
  return <Lab title="跟着 getTitle 找 current">
    <Choices label="定义位置" options={positions} value={defined} onChange={setDefined} />
    <Choices label="调用位置" options={positions} value={called} onChange={setCalled} />
    <div className="js-scope">
      外层 <b data-lit={!inaccessible && defined === '外层'}>current = A</b>
      {defined === '外层' && <samp>getTitle = () =&gt; current</samp>}
      {called === '外层' && <samp>getTitle()</samp>}
      <div className="js-scope">
        阅读页面 <b data-lit={!inaccessible && defined !== '外层'}>current = B</b>
        {defined !== '外层' && <samp>getTitle = () =&gt; current</samp>}
        {called !== '外层' && <samp>getTitle()</samp>}
      </div>
    </div>
    <p role="status">{inaccessible ? 'ReferenceError，外层找不到内层的 getTitle。' :
      'getTitle → ' + defined + ' → 文章 ' + (called === '外层' ? getTitle() : read())}</p>
  </Lab>
}

export function BeforeDeclaration() {
  const [kind, setKind] = useState<typeof declarations[number]>('不声明')
  const result = {
    '不声明': '0.9，继续向外查找',
    var: 'undefined，局部变量已经初始化，还没赋值',
    let: 'ReferenceError，局部变量还没初始化',
    const: 'ReferenceError，局部变量还没初始化',
  }
  return <Lab title="在声明之前读取 discount">
    <Choices label="函数里的声明" options={declarations} value={kind} onChange={setKind} />
    <p>先执行 <code>console.log(discount)</code>，{kind === '不声明' ? '函数内没有同名声明。' :
      <>下一行才是 <code>{kind} discount = 0.8</code>。</>}</p>
    <p role="status">{result[kind]}</p>
  </Lab>
}
