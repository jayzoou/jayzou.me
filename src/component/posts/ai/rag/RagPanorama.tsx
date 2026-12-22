import { useEffect, useState } from 'react'
import { Braces, CheckCheck, ChevronDown, Database, FileSearch, Monitor, Network, Server, Sparkles, Waypoints } from 'lucide-react'
import { paths, ragNodes, revision, buildOrder, ragHelpPath } from '../../../../../shared/ai/rag'
import { defaults, question, payload, replay, type Experiment } from '../../../../../shared/ai/ragLab'
import { initialView, encodeView, decodeView, selectNode } from '../../../../lib/ragView'
import type { Lane } from '../../../panorama/FlowMap'
import PanoramaLesson, { type PanoramaCourse } from '../../../panorama/PanoramaLesson'
import Lab, { RankingLab, EvidenceLab } from './Experiment'
import { GuideHint } from './NodeDemo'

const code = import.meta.glob<[string, string][][]>('/pages/posts/ai/rag/**/*.txt', { query: '?lesson', import: 'default' })
const lanes: Lane[] = [
  { id: 'client', title: '前端', subtitle: 'React', color: '#8ec7ff', icon: <Monitor/> },
  { id: 'service', title: '后端', subtitle: 'Next.js', color: '#83dbbd', icon: <Server/> },
  { id: 'encoder', title: '向量模型', subtitle: 'Ollama · bge-m3', color: '#bca9fa', icon: <Waypoints/> },
  { id: 'database', title: '数据库', subtitle: 'PostgreSQL', color: '#efc57c', icon: <Database/>, group: 'chunks' },
  { id: 'vector', title: '向量库', subtitle: 'pgvector · 同库', color: '#efc57c', icon: <Network/>, group: 'chunks' },
  { id: 'llm', title: '生成模型', subtitle: 'LLM', color: '#ffa990', icon: <Sparkles/>, empty: '入库无需生成回答' },
]
const checks: Lane[] = [
  { id: 'script', title: '评测脚本', subtitle: 'Node.js', color: '#83dbbd', icon: <Braces/> },
  { id: 'records', title: '评测数据', subtitle: '本地记录', color: '#efc57c', icon: <FileSearch/> },
  { id: 'human', title: '人工复核', subtitle: '逐句判断', color: '#8ec7ff', icon: <CheckCheck/> },
]

// The learning site is a separate build. Do not link public readers to a loopback service.
function PracticeLink({ ranking = false }: { ranking?: boolean }) {
  const [origin, setOrigin] = useState('')
  useEffect(() => {
    const configured = import.meta.env.VITE_LEARN_ORIGIN
    if (configured && /^https:\/\/[\w.-]+(:\d+)?\/?$/.test(configured)) setOrigin(new URL(configured).origin)
    else if (['localhost', '127.0.0.1'].includes(location.hostname)) setOrigin('http://127.0.0.1:5190')
  }, [])
  if (ranking && origin) return <p data-knowledge-exclude="">
    <a href={origin + '/courses/retrieval-decisions/ranking/'}>去学习站重排同一批候选，核对前 3 条和前 5 条 →</a>
  </p>
  return origin ? <p data-knowledge-exclude="">
    如果只拿到请求记录，你会先查哪一步？{' '}
    <a href={origin + '/courses/grounded-answers/verify/#diagnose'}>去学习站排查一次 RAG 故障 →</a>
  </p> : null
}

function CitationCheck() {
  const original = replay(defaults)
  const shifted = replay({ ...defaults, zero: true })
  return <>
    <p>我用一份模拟的图书馆指南检查 RAG 的引用。关门时间答对了，引用也一定对吗？</p>
    <blockquote>{question}<br/><strong>{original.answer}</strong></blockquote>
    <details>
      <summary>核对引用 [1]<ChevronDown size={16} aria-hidden /></summary>
      <p>资料按周日、周六排列。从 1 开始编号，[1] 指向「{original.cited?.content}」。</p>
      <p>保留这句回答，只把资料改成从 0 开始编号。现在周日是 [0]，[1] 指向「{shifted.cited?.content}」。</p>
      <p data-reading-point=""><strong>两次都能找到 [1]，<em>只有第一次</em>能证明周日几点关门。</strong></p>
    </details>
  </>
}

const course: PanoramaCourse<Experiment> = {
  id: 'rag', title: 'RAG 全景教程', project: 'kb-qa', revision, helpPath: ragHelpPath,
  opening: () => <CitationCheck />,
  intro: <>RAG 让 AI 先查资料再回答。沿着这次提问，看编号怎样从检索结果传到页面。</>,
  initialView, encodeView, decodeView, selectNode, paths, code, payload,
  build: buildOrder.flatMap(id => ragNodes.filter(n => n.id === id)),
  lanes: path => path.id === 'verify' ? checks : lanes,
  label: view => view.path === 'ingest' ? '图书馆指南.md' : view.path === 'answer' ? question : replay(view.experiment).answer,
  legend: path => path.id === 'verify' ? '回看评测记录，无需重跑模型'
    : 'PostgreSQL 与 pgvector 共用 chunks 表 · 同一' + (path.id === 'answer' ? '条 SQL' : '次写入'),
  guideHint: (node, value) => <GuideHint id={node.id} value={value}/>,
  nodeLab: ({ node, view, change }) => <Lab node={node} step={view.step} technical={view.technical} value={view.experiment} change={change}/>,
  supplementAnchor: 'heading-4',
  supplement: path => path.id === 'ingest' ? undefined : path.id === 'verify'
    ? { title: '真实评测 · 证据齐了，为什么还扣分？', content: <><EvidenceLab/><PracticeLink/></> }
    : { title: '增强实验 · 混合检索、融合与重排', content: <><RankingLab/><PracticeLink ranking/></> },
}

export default function RagPanorama() {
  return <PanoramaLesson course={course}/>
}
