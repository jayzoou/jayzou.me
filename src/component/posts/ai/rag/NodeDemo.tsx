import { useState } from 'react'
import { replay, type Experiment } from '../../../../../shared/ai/ragLab'
import styles from '../../../panorama/Panorama.module.css'

const prompts: Record<string, string> = {
  upload: '留意文件名和文件内容，哪一个被放进了表单？',
  validate: '试着提交一个空文件。它应该在哪一层被拦住？',
  parse: '试想还有另一家分馆。记住标题，才分得清两份时间表。',
  chunk: '切到「按栏目」，看看两个日期会不会被放到一起。',
  embed: '数一数，切分方式变了以后还要生成几条向量？',
  store: '打开传递数据，对照原文和向量在表里的位置。',
  schema: '先看 embedding 列的维度。模型一换，这个数字也要重新核对。',
  progress: '逐条播放，看看文件上传完和文档可查之间还差哪几步。',
  question: '试着点开传递数据。浏览器有把整篇文档再次发过去吗？',
  request: '选一个带引号的数字，看看请求能否通过校验。',
  encode: '换一条意思无关的候选，观察和问题之间的距离怎么变。',
  filter: '看 WHERE 条件。换一份文件，其他分馆的记录还会出现吗？',
  retrieve: '把 K 调到 1，再移除周日资料。第一名依然存在，它能回答问题吗？',
  context: '展开传递数据，再改变 K。哪些字真正出现在 evidence 里？',
  generate: '移除周日资料，想想此时怎样回答才算有根据。',
  stream: '逐条播放消息，看看来源和第一段文字谁先出现。',
  citation: '点 [1] 查看原文，再运行核对。留意原文里的星期。',
  capture: '在消息里分别找出候选、文字和结束原因。',
  coverage: '移除周日资料。只有周六的片段时，答案还找得到依据吗？',
  number: '换一下编号起点，看看 [1] 指向了哪一天。',
  check: '把回答换成周六的时间，再核对一次。编号还存在吗？',
  diagnose: '分别试试没找到和没写完。这两种失败该从哪一层排查？',
  metrics: '比较两种配置。多找对几题，需要多等多久？',
}

export function GuideHint({ id, value }: { id: string; value: Experiment }) {
  if (id === 'retrieve' && value.omit) return '周六现在排在第一。就算 K 调到 5，也找不回已移除的周日时间。'
  if (id === 'citation' && value.zero) return '第一段被编成 0 号了。试试从 1 开始编号，再点 [1]。'
  return prompts[id]
}

export default function NodeDemo({ id, value }: { id: string; value: Experiment }) {
  const [index, setIndex] = useState(0)
  const { hits, answer } = replay(value)
  if (id === 'stream' || id === 'capture' || id === 'progress') {
    const upload = id === 'progress'
    const frames = upload ? ['parsing', 'chunking', 'embedding', 'committing', 'done']
      : ['data-sources', 'text-delta', 'text-delta', 'finish']
    const parts = upload ? ['读取文档', '切分正文', '生成向量', '写入数据库', '文档已可检索']
      : ['收到 ' + hits.length + ' 条来源，正文仍为空', '周日', answer, answer + ' · 完成']
    return <div className={styles.lab}>
      <div className={styles.between}><small>本地事件回放 · {index + 1} / {frames.length}</small>
        <button onClick={() => setIndex((index + 1) % frames.length)}>{index === frames.length - 1 ? '重新播放' : '下一条事件'}</button>
      </div>
      <div className={styles.mono}>{frames[index]}</div><div role="status">{parts[index]}</div>
    </div>
  }
  if (id === 'encode') {
    const candidates = [{ text: '星期天的闭馆时间', x: .94, y: .26 }, { text: '借书证办理', x: .12, y: .91 }]
    const { x, y } = candidates[index]
    const distance = 1 - x / Math.hypot(x, y)
    return <div className={styles.lab}>
      <div className={styles.row}>{candidates.map((c,i) => <button key={i} aria-pressed={index === i} onClick={() => setIndex(i)}>{c.text}</button>)}</div>
      <svg viewBox="0 0 212 104" width="100%" height="105" aria-label="问题和候选的向量方向" role="img">
        <path d="M45 4V90H180" stroke="#646971" fill="none"/>
        <path d="M45 90H127" stroke="#ffbf70" strokeWidth="3"/>
        <path d={`M45 90l${x * 82} ${-y * 82}`} stroke="#8ce5c7" strokeWidth="3"/>
        <text x="135" y="94" fill="#ffbf70" fontSize="11">问题</text>
        <text x={53 + x * 82} y={92 - y * 82} fill="#8ce5c7" fontSize="11">候选</text>
      </svg>
      <div role="status">余弦距离 {distance.toFixed(3)} · 越小越接近</div>
      <small>手设二维坐标，仅演示计算。实际模型返回 1024 维。</small>
    </div>
  }
  const options: Record<string, [string, string][]> = {
    validate: [['Markdown', '进入解析'], ['空文件', '400 · 请选择非空文件'], ['12 MiB', '413 · 超过大小限制'], ['图片', '415 · 不支持的格式']],
    diagnose: [['没有来源', '先查检索范围和文档版本。'], ['时间写错', '对照原文，核查输入给模型的证据。'], ['没有写完', '检查 finishReason。若为 length，检查输出预算。']],
    metrics: [['纯向量', '9 / 16 命中'], ['加入融合', '12 / 16 命中'], ['再做重排', '16 / 16 命中 · 重排中位耗时 906 ms']],
  }
  if (id === 'request') {
    const inputs = [undefined, 2, '2', 21]
    const k = inputs[index] ?? 5
    const valid = typeof k === 'number' && Number.isInteger(k) && k > 0 && k <= 20
    return <div className={styles.lab}>
      <div className={styles.row}>传入 k {inputs.map((n,i) => <button key={i} aria-pressed={index === i} onClick={() => setIndex(i)}>{n === undefined ? '省略' : JSON.stringify(n)}</button>)}</div>
      <div role="status" className={styles.output} data-fail={!valid}>{valid ? '通过 · k = ' + k : '400 · INVALID_K'}</div>
      <small>单独测试参数校验，图上的实验 K 保持不变。</small>
    </div>
  }
  const items = options[id]
  return <div className={styles.lab}>
    <div className={styles.row}>{items.map(([label], i) => <button key={i} aria-pressed={index === i} onClick={() => setIndex(i)}>{label}</button>)}</div>
    <div role="status">{items[index][1]}</div>
    <small>{id === 'metrics' ? '2026-12-07 站内评测 · 45 篇样本 · Hit@5' : '教学样本 · 本地对照'}</small>
  </div>
}
