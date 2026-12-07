import { useState } from 'react'
import ArticleTable from '../../ArticleTable'

const scenarios = {
  rescue: {
    label: '术语救回：只有一路找到的证据块',
    vector: ['证据块 · useMemo 条目', '目录块 · React 目录', '证据块 · useCallback 条目'],
    lexical: ['术语块 · useSyncExternalStore 条目', '证据块 · useMemo 条目', '目录块 · React 目录'],
    note: '术语块只出现在关键词路第 1 名。纯向量 top-3 里没有它；融合后它进入 top-3，挤掉只在一个路里排第 3 的 useCallback 块。',
  },
  squeeze: {
    label: '反例：两路都高排的目录块',
    vector: ['目录块 · React 目录', '目录块 · 性能目录', '证据块 · 重渲染条目'],
    lexical: ['目录块 · React 目录', '目录块 · 性能目录', '证据块 · 缓存条目'],
    note: '两个目录块在两路都排前二，融合分数叠加后稳稳占住前二；只在一个路里排第 3 的证据块谁也无法把它们挤下去。融合放大共识，也放大共同偏见。',
  },
}

function fuse(vector: string[], lexical: string[], c: number) {
  const merged = new Map<string, { label: string, vector: number | null, lexical: number | null, score: number }>()
  const add = (list: string[], path: 'vector' | 'lexical') => list.forEach((label, rank) => {
    const entry = merged.get(label) || { label, vector: null, lexical: null, score: 0 }
    entry[path] = rank + 1
    entry.score += 1 / (c + rank + 1)
    merged.set(label, entry)
  })
  add(vector, 'vector')
  add(lexical, 'lexical')
  return [...merged.values()].sort((a, b) => b.score - a.score)
}

export default function RrfDemo() {
  const [scenario, setScenario] = useState<'rescue' | 'squeeze'>('rescue')
  const [c, setC] = useState(60)
  const { vector, lexical, note } = scenarios[scenario]
  const rows = fuse(vector, lexical, c)

  return <figure
    className="mx-0 my-6 rounded-lg border border-solid p-4"
    style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
  >
    <figcaption className="font-semibold">RRF 融合手算：名次倒数相加，分数不直接相加</figcaption>
    <p>两路各取 top-3。每个块的融合分 = 各路 1/(c + 名次) 之和；只出现在一路的块也有分。拖动 c 看它如何改变「单路高排」与「两路中排」的胜负。</p>
    <div className="flex flex-wrap items-center gap-2">
      {(Object.keys(scenarios) as Array<'rescue' | 'squeeze'>).map(key =>
        <button key={key} type="button" aria-pressed={scenario === key} onClick={() => setScenario(key)}>{scenarios[key].label}</button>)}
    </div>
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="text-sm" htmlFor="rrf-c">c = {c}</label>
      <input id="rrf-c" type="range" min="1" max="100" value={c} onChange={event => setC(Number(event.target.value))} />
    </div>
    <ArticleTable aria-label="RRF 融合计算过程" style={{ display: 'table', tableLayout: 'fixed' }}>
      <thead><tr>
        <th scope="col">块</th>
        <th scope="col">向量路名次</th>
        <th scope="col">关键词路名次</th>
        <th scope="col">融合分</th>
        <th scope="col">融合后名次</th>
      </tr></thead>
      <tbody>{rows.map((row, index) => <tr key={row.label}>
        <th scope="row">{row.label}</th>
        <td>{row.vector ?? '未召回'}</td>
        <td>{row.lexical ?? '未召回'}</td>
        <td><code className="text-sm">{row.score.toFixed(5)}</code></td>
        <td>{index + 1}</td>
      </tr>)}</tbody>
    </ArticleTable>
    <p className="mb-0 text-sm">{note}</p>
  </figure>
}