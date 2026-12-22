import { useState } from 'react'
import { readRecord } from '../records'
import { lesson, lessons } from './material'
import { passed, type StreamDraft } from './streamTrial'

function prior(id: string) {
  const i = lessons.findIndex((u) => u.id === id)
  const prev = lessons[i - 1]
  if (!prev || id === 'import') return
  const saved = readRecord<(StreamDraft & { verified: boolean }) | null>('jay.studio.v1.' + prev.id, null)
  if (!saved?.source) return
  const next = lesson(id).start
  const result = { title: prev.title, source: saved.source, checked: passed(saved.proof) || saved.verified }
  // V4 owns persistence. Carry only the verified end-of-stream guard, never the V3 commit.
  if (id === 'lost-ack' && passed(saved.proof)) {
    const start = saved.source.indexOf('    if (!text) answer.textContent')
    const end = saved.source.indexOf('    remember(question, text)', start)
    const left = next.indexOf('    if (!text) answer.textContent')
    const right = next.indexOf('    save(question, text, mode)', left)
    if (start >= 0 && end > start && left >= 0 && right > left) {
      const before = next.slice(left, right),
        after = saved.source.slice(start, end)
      if (after.includes('done') && after.includes('return') && !after.includes('remember('))
        return { ...result, before, after, merged: next.slice(0, left) + after + next.slice(right) }
    }
  }
  return result
}
export function ContinueLesson({ id, source, apply }: { id: string; source: string; apply: (s: string) => void }) {
  const [previous] = useState(() => prior(id))
  const [undo, backup] = useState<string>()
  if (!previous) return null
  return (
    <details className="carry">
      <summary>沿用我的版本 · {previous.title}</summary>
      <p>{previous.checked ? '上节有验证记录。' : '上节草稿尚未验证。'}本节有新增代码，两个版本分别保存。</p>
      {'merged' in previous && previous.merged ? (
        <>
          <p>只沿用上节写入前的判断，保留本节的保存与回执逻辑。合并后请重新运行。</p>
          <small>本节起点</small>
          <pre>{previous.before}</pre>
          <small>上节的判断</small>
          <pre>{previous.after}</pre>
          <button
            className="outline"
            disabled={!!undo || source !== lesson(id).start}
            onClick={() => {
              backup(source)
              apply(previous.merged!)
            }}
          >
            沿用上节判断
          </button>
          {undo !== undefined && source === previous.merged && (
            <button
              className="quiet"
              onClick={() => {
                apply(undo)
                backup(undefined)
              }}
            >
              撤销合并
            </button>
          )}
        </>
      ) : (
        <p>这里无法自动合并，可以打开上节代码，挑出想保留的部分。</p>
      )}
      <details>
        <summary>对照上节完整代码</summary>
        <textarea className="source-editor" readOnly aria-label="上节代码" value={previous.source} />
      </details>
    </details>
  )
}
