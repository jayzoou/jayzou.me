import { useState } from 'react'
import { ChevronDown, MessagesSquare, Send } from 'lucide-react'
import { conversation, greeting } from '../../shared/ai/streamLab'
import { defaults } from '../../shared/ai/streamState'
import { defaults as library, question, replay } from '../../shared/ai/ragLab'
import { ScenarioSwitch } from '../../shared/experiments/LabControls'
import { Cat } from './NightDesk'

const record = conversation({ ...defaults, turn: 2 }).messages
const choices = ['只发追问', '带上上一轮'] as const

function CompareMessages() {
  const [mode, select] = useState<typeof choices[number]>(choices[0])
  const { messages } = conversation({ ...defaults, turn: 2, limit: mode === choices[0] ? 0 : 1 })
  const included = messages.some(m => m.content === greeting)
  return <section className="request-demo" aria-label="对照聊天记录和本次请求">
    <div className="between demo-bar">
      <h2>试着发同一句追问</h2>
      <small><span className="signal"/>本地模拟</small>
    </div>
    <div className="request-pair">
      <div>
        <h3><MessagesSquare size={16}/>屏幕上的聊天记录</h3>
        <div className="chat">{record.map(m => m.role === 'user'
          ? <span key={m.content} className="you">{m.content}</span>
          : <span key={m.content} className="reply"><Cat/><span>{m.content}</span></span>)}
        </div>
      </div>
      <div className="sent">
        <h3><Send size={16}/>本次请求<span>{messages.length} 条消息</span></h3>
        <div className="message-list">
          {!included && <div className="omission">上一轮问答未发送</div>}
          <ol aria-label="发给模型的消息">{messages.map(m =>
            <li key={m.content}><code>{m.role}</code>{m.content}</li>)}</ol>
        </div>
      </div>
    </div>
    <div className="send-choice">
      <ScenarioSwitch label="选择发送哪些消息" choices={choices} value={mode} onChange={select}/>
      <div className="model-reply" aria-live="polite" aria-atomic="true">
        <Cat/><div><strong>{included ? '你的代号是青梧。' : '我还不知道你的代号。'}</strong>
          <p>{included ? '发了 3 条消息，第一条就写着「青梧」。' : '只发了 1 条消息。单看这个问题，找不到代号。'}</p>
        </div>
      </div>
    </div>
    <details className="payload">
      <summary><ChevronDown size={15}/>查看本次请求里的 messages</summary>
      <pre tabIndex={0}><code>{JSON.stringify({ messages }, null, 2)}</code></pre>
    </details>
  </section>
}

function LibraryCheck() {
  const guide = replay({ ...library, k: 2, wrong: true })
  const missing = replay({ ...library, omit: true, k: 1 })
  return <section className="reading-part">
    <h2>换成一份图书馆指南呢？</h2>
    <p>你在侧栏打开指南，明明看见「{guide.paragraphs[0]}」。你问「{question}」，助手却说「根据现有资料，无法确定」。你会先查哪里？</p>
    <details className="library-check">
      <summary><ChevronDown size={17}/>核对这次发给模型的资料</summary>
      <p>先把问题和随它一起发出的原文放在一起看。</p>
      <div className="evidence"><span>问题</span>{question}<span>资料</span>{missing.evidence[0].text}</div>
      <p>资料里只有周六。假如要求助手只按提供的资料回答，它说无法确定反而合理。下一步该查程序为什么只选了周六那段。</p>
      <p>再看一次。这回两段都发了，助手也标了出处。</p>
      <div className="evidence"><span>资料</span><div>{guide.evidence.map(e => <div key={e.n}>[{e.n}] {e.text}</div>)}</div>
        <span>回答</span>{guide.answer}</div>
      <p>对照 [1]，周日是 17:00。回答把周六的时间写给了周日。资料给全了，引用编号也存在，答案依然可能和原文矛盾。</p>
    </details>
  </section>
}

export function ContextBody() {
  return <>
    <p>阿橘刚回过「{record[1].content}」，转眼就答不出「{record[2].content}」。聊天记录还在，关键是你追问时，应用有没有把上一轮也发给模型。</p>
    <CompareMessages/>
    <section className="reading-part">
      <h2>那句「青梧」去了哪里？</h2>
      <p>在这个对话框里，显示聊天记录和组装下一次请求是两步。只发追问时，模型拿到的全部线索就是「{record[2].content}」。换成「带上上一轮」，程序把你说的话和阿橘的回答放在追问前面。模型这才有了回答的依据。</p>
      <p>课程里有个容易看走眼的瞬间。阿橘已经把「青梧」两个字打完了，连接却在结束标记到达前断开。这个版本只把完整问答放进下一轮，所以你能在气泡里读到「青梧」，却在下一次请求里找不到它。</p>
    </section>
    <section className="reading-part">
      <h2>一定要把聊天记录全发一遍吗？</h2>
      <p>假设应用把之前的对话压缩成一句「用户的代号是青梧」。问代号，线索仍然够用。换成「我当时的原话是什么？」，这句摘要就不够了。</p>
      <p>模型一次能处理的内容有上限，常说的<strong>上下文窗口</strong>指的就是这个容量。对话变长时，应用可能只保留最近几轮，或把早些时候的内容整理成摘要。留下什么，取决于接下来要回答什么。</p>
      <p>有些应用还会在服务端补上指令、长期保存的偏好或从资料里找到的段落。比如你上个月保存了「请用中文回答」，只有当应用把这条偏好带进本轮，它才成了这次回答的上下文。排查时，要看<strong>交给模型的最终输入</strong>，浏览器发出的那条问题可能只是其中一部分。</p>
    </section>
    <LibraryCheck/>
    <p className="takeaway">下次遇到 AI「忘了」，先找出回答需要的那句话，再去本轮输入里找它。找不到，查它在哪一步被漏掉了。找得到，再对照原句核实回答。</p>
  </>
}
