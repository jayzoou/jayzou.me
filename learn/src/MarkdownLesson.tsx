import remarkGfm from 'remark-gfm'
import { blind, frameLab } from './foundation'
import { blog } from './course'
import { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import { markdownUnits } from './markdownUnits'
import './markdownLesson.css'

const message = '合计 80 元，**不含运费**。'
const intro = '见[运费说明][fee]。'
const tail = '\n\n[fee]: #shipping'
function Output({ parts }: { parts: string[] }) {
  return (
    <div className="md-result" aria-live="polite">
      {parts.map((s, i) => (
        <Markdown remarkPlugins={[remarkGfm]} key={i} skipHtml disallowedElements={['img']}>
          {s}
        </Markdown>
      ))}
    </div>
  )
}
function Split() {
  const [end, move] = useState(message.indexOf('运费'))
  const [full, finish] = useState(false)
  const a = message.slice(0, end)
  const b = message.slice(end)
  return (
    <>
      <p>
        同一条回答的两段文字已经解码。这里可以移动交界处，观察星号落在哪一边。先猜第二段到了以后，哪种写法能把「不含运费」全变成粗体。
      </p>
      <label>
        切分位置 · 第 {end} 个字符后
        <input
          aria-label="切分位置"
          type="range"
          min={1}
          max={message.length - 1}
          value={end}
          onChange={(e) => move(Number(e.target.value))}
        />
      </label>
      <pre>
        {a}│{b}
      </pre>
      <button className="primary" onClick={() => finish(!full)}>
        {full ? '退回第一段' : '接收第二段'}
      </button>
      <h2>每段单独解析，再追加</h2>
      <Output parts={full ? [a, b] : [a]} />
      <h2>保留原文，更新整条消息</h2>
      <Output parts={[full ? message : a]} />
      <p>
        上面每段都是独立的文档。移动切分位置，让四颗星号落在同一段，粗体也会出现。再数数段落，和整条解析的结果一样吗？
      </p>
      <p>真实页面可能合并几次更新。这里手动分两步，便于观察每一步的解析结果。</p>
    </>
  )
}
function Reference() {
  const [table,complete] = useState(false)
  const [closed, change] = useState(false)
  const [frozen, freeze] = useState(true)
  return (
    <>
      <p>沿用上一节的消息框。这次在空行后收到链接地址。如果只保留第一段的显示结果，谁能把前面的方括号改成链接？</p>
      <pre>
        {intro}
        {closed ? tail : '\n\n'}
      </pre>
      <button className="primary" onClick={() => change(!closed)}>
        {closed ? '撤回定义' : '收到地址定义'}
      </button>
      <label>
        <input type="checkbox" checked={frozen} onChange={(e) => freeze(e.target.checked)} />{' '}
        空行之前的段落不再解析
      </label>
      <Output parts={!closed ? [intro] : frozen ? [intro, tail] : [intro + tail]} />
      <p>
        定义只给名字 fee
        绑定地址。第一段和定义在同一份文档里，解析器才能把两者关联起来。试着先取消勾选，再撤回定义，看看链接何时出现。
      </p>
      <p id="shipping">运费说明 · 示例链接只跳到本页这里。</p>
      <h2>再试一次，这次看表格</h2>
      <p>第一行只有两格文字和竖线。下一行的分隔符到了，支持 GFM 表格的解析器才会把上一行排成表头。</p>
      <button className="quiet" onClick={()=>complete(!table)}>{table?'撤回表格分隔行':'补上表格分隔行'}</button>
      <pre>{table?'| 地区 | 运费 |\n| --- | --- |\n| 本市 | 5 元 |':'| 地区 | 运费 |'}</pre>
      <Output parts={[table?'| 地区 | 运费 |\n| --- | --- |\n| 本市 | 5 元 |':'| 地区 | 运费 |']}/>
    </>
  )
}
function Flush() {
  const [stage, step] = useState(0)
  const [flush, setFlush] = useState(true)
  const [answer, write] = useState('')
  const [seen, reveal] = useState(false)
  const [unsafe,insert] = useState(false)
  function reset(){ step(0); write(''); reveal(false) }
  const first = message.slice(0, message.indexOf('运费'))
  const value = stage === 0 ? first : message
  const screen = stage === 2 && flush ? message : first
  return (
    <>
      <p>
        这次保留整条原文，按帧合并更新。下面手动重放一个时序。第一段已经显示，第二段刚进缓冲区，流就结束了。结束处理会取消待执行的帧回调。
      </p>
      <label>
        <input
          type="checkbox"
          checked={flush}
          onChange={(e) => {
            setFlush(e.target.checked)
            reset()
          }}
        />{' '}
        取消回调时立刻用最新原文更新
      </label>
      <button className="primary" onClick={() => stage === 2 ? reset() : step(stage + 1)}>
        {['收到最后一段', '先结束，再等下一帧', '重新演练'][stage]}
      </button>
      <h2>消息原文</h2>
      <pre>{value}</pre>
      <h2>屏幕上的内容</h2>
      <Output parts={[screen]} />
      <p role="status">
        {
          [
            '第一段已显示',
            '已安排一次更新，还没执行',
            flush ? '已结束，最后一段已显示' : '已结束，最新原文仍未显示',
          ][stage]
        }
      </p>
      <p>关掉勾选再做一次。原文已经齐了，为什么界面上仍是半句话？如果那一帧已执行，结束时还有必要再渲染一次吗？</p>
      <label>
        独立复述
        <textarea
          rows={3}
          value={answer}
          onChange={(e) => {
            write(e.target.value)
            reveal(false)
          }}
        />
      </label>
      <button className="quiet" disabled={!answer.trim()} onClick={() => reveal(true)}>
        核对这条时序
      </button>
      {seen && (
        <p>
          最后一次更新还在等待，取消它会让界面停在前一次结果。有待处理的文字才需要补一次。若已经显示完，又没有新文字，就无须再算。正常结束和断流要分开处理。
        </p>
      )}
      <p>
        独立实作时自己写 receive 和
        finish，保持顺序、改变切点，核对最终原文与排版，再测结束后迟到的回调。这里的演练不计入个人记录。
      </p>
      <details><summary>每一小段都重算，代价多大？</summary>
        <p>在本机聊天项目里，把同一条 165 个字符的回答分别按每个字符、每 8 个字符更新。内容包括表格、链接和代码围栏。三轮计时中位数分别是 8.4 和 1.6 毫秒，调用次数从 165 降到 21，最后生成的 DOM 一致。</p>
        <p>这次用的是项目里的 marked 和 DOMPurify，测的是分离节点上的解析和更新。真实页面还要布局、绘制。这里每 8 字一组只为控制调用次数，聊天时按帧合并，避免短句一直凑不满一组。</p>
      </details>
      <h2>文字能看见，地址能打开吗？</h2>
      <button className="quiet" onClick={()=>insert(!unsafe)}>{unsafe?'移除示例':'加入不可信链接'}</button>
      {unsafe && <div className="link-preview"><pre>[查看运费](javascript:void)</pre>
        <Markdown components={{a:({children})=><span>{children}</span>}} skipHtml>{'[查看运费](javascript:void)'}</Markdown>
        <p>本例把外来链接只显示成文字，不挂地址。上一节只给站内示例一个固定锚点。实际聊天框还要检查最终 DOM，别把模型输出当作可信 HTML。</p></div>}
      <p><a href={frameLab}>实作 · 补上最后一帧</a> · <a href={blind('stream-frame-tail')}>闭卷练习 · 尾段去了哪里</a></p>
      <h2 id="cost">重写时保留哪一份</h2>
      <p>本机模拟同一问题的三次请求。第一份成功，第二份中途断开，界面恢复第一份。第三份成功才替换。下一轮只带最后一份，统计里却有两次已知用量。中断那次没有用量，只能记作未知。若收到用量但回答因长度上限被截断，用量照记，半句仍不进历史。</p>
      <p><a href={blind('stream-history-cost')}>闭卷练习 · 历史和费用</a></p>
      <a className="inline-link" href="/courses/reliable-chat/stream/">
        回到对话框第 3 节，比较正常结束和断流
      </a>
    </>
  )
}
export function MarkdownLesson({ index }: { index: number }) {
  const [origin,setOrigin]=useState(blog)
  useEffect(()=>{if(['localhost','127.0.0.1'].includes(location.hostname)) setOrigin('http://127.0.0.1:5173')},[])
  const Content = [Split, Reference, Flush][index]
  return (
    <article className="md-trial">
      <span className="kicker">流式 Markdown · 第 {index + 1} 节 / 共 3 节</span>
      <h1>{markdownUnits[index].title}</h1>
      <nav>
        {markdownUnits.map((u, i) => (
          <a key={u.path} href={u.path} aria-current={i === index ? 'page' : undefined}>
            {i + 1} {u.title}
          </a>
        ))}
      </nav>
      <Content />
      <p><a href={origin+'/posts/frontend/streaming-markdown/'}>读博客 · 聊天里的星号，为什么过一会儿才变成粗体？</a></p>
      <nav>
        {index > 0 && <a href={markdownUnits[index - 1].path}>上一节</a>}
        {index < 2 && <a href={markdownUnits[index + 1].path}>下一节 · {markdownUnits[index + 1].title}</a>}
      </nav>
    </article>
  )
}
