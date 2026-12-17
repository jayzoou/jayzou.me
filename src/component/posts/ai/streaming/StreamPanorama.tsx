import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Braces, Database, Monitor, Server, Sparkles } from 'lucide-react'
import { streamHelpPath, streamPaths, streamNodes, streamRevision } from '../../../../../shared/ai/streaming'
import { conversation, greeting, playback, timing } from '../../../../../shared/ai/streamLab'
import type { StreamExperiment } from '../../../../../shared/ai/streamState'
import { initialView, selectNode, encodeView, decodeView } from '../../../../lib/streamView'
import type { Lane } from '../../../panorama/FlowMap'
import PanoramaLesson, { type PanoramaCourse } from '../../../panorama/PanoramaLesson'
import Experiments, { NodeSample } from './Experiments'

const lanes: Lane[] = [
  { id: 'ui', title: '用户界面', subtitle: '聊天窗口', icon: <Monitor/>, color: '#8ec7ff' },
  { id: 'browser', title: '前端逻辑', subtitle: 'JavaScript', icon: <Braces/>, color: '#bca9fa' },
  { id: 'store', title: '会话存储', subtitle: 'localStorage', icon: <Database/>, color: '#efc57c' },
  { id: 'server', title: '代理服务', subtitle: 'Node.js', icon: <Server/>, color: '#83dbbd' },
  { id: 'model', title: '模型服务', subtitle: 'DeepSeek', icon: <Sparkles/>, color: '#ffa990' },
]
const labels: Record<string,string> = {
  reply: '青梧的第一轮对话 · 本地回放', memory: '哪几条会发给模型？',
  cancel: '在结束标记之前停下来', speed: '一条回复的时间线 · 模拟',
}

function payload(name: string, e: StreamExperiment) {
  const { moment: m, committed, status } = playback(e)
  const history = conversation(e)
  const times = timing(e)
  const samples: Record<string, unknown> = {
    messages: [{ role: 'user', content: greeting }], nextRequest: history.messages, stream: { model: 'deepseek-flash', stream: true },
    data: 'data: {"choices":[{"delta":{"content":"你好"}}]}', bytes: m.hex, decoded: m.decoded,
    event: m.events, delta: m.events.filter(d => d !== '[DONE]').map(d => JSON.parse(d).choices[0].delta.content),
    answer: m.text, result: { done: m.done, committed, status },
    turn: { user: greeting, assistant: '你好青梧' }, turns: [{ user: greeting, assistant: '你好青梧' }], session: e.session,
    recent: history.messages.slice(0, -1), signal: { aborted: e.end === 'stop' },
    close: '提前关闭 → writableFinished 为 false', abort: 'controller.abort()', EOF: '未收到 [DONE] → interrupted',
    retry: '429 → backoffMs → 至多重试一次', headers: 'Content-Type: text/event-stream',
    first: { firstContentMs: times.first }, paint: { paintMs: times.paint },
    usage: { elapsedMs: times.done, usage: null }, cost: { cost: null },
  }
  return JSON.stringify(samples[name], null, 2)
}

const course: PanoramaCourse<StreamExperiment> = {
  id: 'streaming', title: '流式对话全景教程', project: '流式聊天', revision: streamRevision, helpPath: streamHelpPath,
  intro: <>模型每写好一小段，网页就能显示一小段。<strong>SSE 用一条 HTTP 响应，接连送来这些片段。</strong></>,
  paths: streamPaths, initialView, selectNode, encodeView, decodeView, payload,
  code: import.meta.glob<[string, string][][]>('/pages/posts/ai/streaming/**/*.txt', { query: '?lesson', import: 'default' }),
  build: ['proxy','generate','relay','send','decode','frame','delta','paint','finish','commit','record','session','trim','follow',
    'abort','close','upstream','broken','retry','headers','first','render','usage','cost'].map(id => streamNodes.find(n => n.id === id)!),
  lanes: path => lanes.filter(l => path.nodes.some(n => n.lane === l.id)),
  label: view => labels[view.path],
  legend: path => path.id === 'cancel' ? '①–③ 主动取消 · ④–⑤ 意外断流与恢复' : '点编号看实现 · 暖色编号标出回放位置',
  guideHint: (node, e) => {
    if (node.id === 'decode') return '选「跨汉字」，关掉流式解码。看看第一块缺了哪两个字节。'
    if (node.id === 'frame') return '先看「等空行」，再往前走一步，比较缓冲和事件。'
    if (node.id === 'finish') return playback(e).committed ? '退回结束前，试一次断流。' : '别急着关页面，先猜猜下一次请求里有没有青梧。'
    return node.example + '。' + node.tip.question
  },
  cursor: ({ path, experiment: e }) => {
    if (path === 'cancel') return e.end === 'broken' ? (e.phase === 3 ? 'retry' : 'broken')
      : ['abort','close','upstream','retry'][e.phase]
    if (path === 'reply') return playback(e).moment.cursor
    return undefined
  },
  player: props => <Experiments {...props}/>,
  nodeLab: props => <><small>{props.node.example}</small><NodeSample {...props}/></>,
}

export default function StreamPanorama() {
  const { hash } = useLocation()
  useEffect(() => {
    if (!/^#heading-[1-6]$/.test(hash)) return
    const heading = document.getElementById(hash.slice(1))
    const details = heading?.closest('details')
    if (details) details.open = true
    const frame = requestAnimationFrame(() => heading?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [hash])
  return <PanoramaLesson course={course}/>
}
