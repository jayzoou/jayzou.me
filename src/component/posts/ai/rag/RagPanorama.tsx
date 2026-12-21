import { Braces, CheckCheck, Database, FileSearch, Monitor, Network, Server, Sparkles, Waypoints } from 'lucide-react'
import { paths, ragNodes, revision, buildOrder, ragHelpPath } from '../../../../../shared/ai/rag'
import { question, payload, replay, type Experiment } from '../../../../../shared/ai/ragLab'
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

const course: PanoramaCourse<Experiment> = {
  id: 'rag', title: 'RAG 全景教程', project: 'kb-qa', revision, helpPath: ragHelpPath,
  intro: <>图书馆周日几点关门？搜到的第一条资料写的却是周六。RAG 让 AI 先查资料再回答，<strong>可排在最前面的那条，未必答得了这道题。</strong></>,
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
    ? { title: '真实评测 · 证据齐了，为什么还扣分？', content: <EvidenceLab/> }
    : { title: '增强实验 · 混合检索、融合与重排', content: <RankingLab/> },
}

export default function RagPanorama() {
  return <PanoramaLesson course={course}/>
}
