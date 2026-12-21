import type { Packet } from './FlowDiagram'
import { htmlFor, streamParts, type Manuscript } from './manuscriptData'
import Sheet from './Sheet'
import type { SiteRun } from './useSiteFlow'
import s from './SiteFlow.module.css'

export default function PacketSheet({ packet, draft, flow, close }: {
  packet: Packet; draft: Manuscript; flow: SiteRun; close: () => void
}) {
  const { off, evidence } = flow
  const { query, item } = evidence
  const matched = flow.phase === 'ask' && packet !== 'html' && !flow.waiting && !flow.ready && off !== 'api'
  const excerpt = off === 'model'
  const reply = excerpt ? evidence.excerpt : item.hint
  const packets = {
    html: ['静态站 → 浏览器', '发布好的 HTML 已经有正文。按钮要等 React 接管才能响应。', htmlFor(draft)],
    json: ['构建时 → 章节库', '资料里只有文章的标题和正文。读者后来点的赞没有写进这份资料。', JSON.stringify(
      matched ? { title: item.heading, text: item.quote } : { title: draft.title, text: draft.body }, null, 2)],
    question: ['浏览器 → 问答服务', off === 'api' ? '服务不可用，问题停在 API 入口，没有进入检索。' : '浏览器发送问题。服务端从自己的章节库查找原文。', query],
    answer: ['问答服务 → 浏览器', excerpt ? '千问已关闭，SSE 传回 BM25 找到的原文。这里展示拼好的摘录。' : 'SSE 把生成的讲解分段送回，AI SDK 将文字拼成一条消息。',
      excerpt ? reply : streamParts(reply).map(delta => 'data: ' + JSON.stringify({ type: 'text-delta', delta })).join('\n\n')],
  }
  const timing = {
    html: '发布时由 SidePages 生成，打开文章时送达',
    json: '发布时由 parse5 提取，供服务端检索',
    question: '提问时从浏览器发出',
    answer: excerpt ? '检索后返回原文摘录' : '生成回答时逐段发送',
  }
  const [title, note, data] = packets[packet]
  return <Sheet title={title} close={close}>
    <div className={s.packet}>
      <small>本地示意 · {matched && !evidence.mine ? evidence.source + ' · ' + item.heading : 'v' + (draft.revision + 1) + ' · ' + draft.title}</small>
      <p>{timing[packet]}</p>
      <pre>{data}</pre>{packet === 'answer' && !excerpt && <p>{reply}</p>}<p>{note}</p>
    </div>
  </Sheet>
}
