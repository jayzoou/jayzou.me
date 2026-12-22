import {useState} from 'react'

const source='data: 猫\n\ndata: 粮\n\n'
const bytes=new TextEncoder().encode(source)
export function ByteTrial() {
  const [end,move]=useState(7)
  const decoder=new TextDecoder()
  const a=bytes.slice(0,end), b=bytes.slice(end)
  const separate=decoder.decode(a)+decoder.decode(b)
  const first=decoder.decode(a,{stream:true})
  const text=first+decoder.decode(b)
  return <details className="byte-trial">
    <summary>拆开一个中文字，再把两条事件放在一起读</summary>
    <p>拖动切点。第 7 个字节属于「猫」，这个字要到第 9 个字节才齐。把切点拖到最右，两条事件就会在第一次读取时一起到达。</p>
    <label>第一次读到 {end} 字节 <input type="range" min="1" max={bytes.length} value={end} onChange={e=>move(Number(e.target.value))} aria-label="字节切点"/></label>
    <pre>各解各的 {JSON.stringify(separate)}{'\n'}保留残字 {JSON.stringify(text)}{'\n'}首次读到的完整事件 {first.split('\n\n').length-1}</pre>
    <p>流式解码器把不完整的字符留到下一次。读出文字后还要按事件边界拆分，保留不完整的行。这里只演示两条以双换行结尾的单行数据，项目里的解析器还处理多行、回车和心跳。</p>
    <h3>首字节到了，正文还要等多久？</h3>
    <p>本机给同一条模拟回答先发心跳和角色，约 160 毫秒后发正文。以下是 Chrome 各跑三次的分项中位数，从发起请求起算，单位为毫秒。</p>
    <pre>{'链路        首字节  正文  提交  收完\n直连          15   175   182  1099\n逐段转发      15   179   182  1103\n攒齐再发    1098  1098  1099  1098'}</pre>
    <p>提交记的是页面写入，不代表屏幕已经亮起。最后一行，数据收完后才来得及更新界面。若只测收完，几乎看不出三者差异。</p>
  </details>
}
