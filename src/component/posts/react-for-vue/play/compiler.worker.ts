import { compile } from './compile'

self.onmessage = ({ data }: MessageEvent<{ id: number; source: string }>) => {
  try {
    self.postMessage({ id: data.id, result: compile(data.source) })
  } catch {
    self.postMessage({ id: data.id, result: { error: '编译失败。请检查代码结构，或重置练习。' } })
  }
}
