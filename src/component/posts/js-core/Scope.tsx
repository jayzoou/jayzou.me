import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

const positions = ['外层', '会员函数内'] as const
const declarations = ['不声明', 'var', 'let', 'const'] as const

export function Lookup() {
  const [defined, setDefined] = useState<typeof positions[number]>('外层')
  const [called, setCalled] = useState<typeof positions[number]>('会员函数内')
  const discount = 0.9
  const getPrice = () => 100 * discount
  function getMemberPrice() {
    const discount = 0.8
    const localPrice = () => 100 * discount
    return defined === '外层' ? getPrice() : localPrice()
  }
  const inaccessible = defined !== '外层' && called === '外层'
  return <Lab title="跟着 getPrice 找折扣">
    <Choices label="定义位置" options={positions} value={defined} onChange={setDefined} />
    <Choices label="调用位置" options={positions} value={called} onChange={setCalled} />
    <Results rows={[
      ['查找路径', inaccessible ? '外层找不到内层的 getPrice' : 'getPrice → ' + (defined === '外层' ? '外层的 0.9' : '会员函数的 0.8')],
      ['100 元的商品', inaccessible ? 'ReferenceError，函数还没被调用' : (called === '外层' ? getPrice() : getMemberPrice()) + ' 元'],
    ]} />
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
