type Entry = { id: number; score: number }
type Swap = { before: Entry[]; from: number; to: number }

export function heapTrace(scores: readonly number[], k: number) {
  const heap: Entry[] = []
  return scores.map((score, id) => {
    const swaps: Swap[] = []
    function swap(from: number, to: number) {
      swaps.push({ before: [...heap], from, to })
      const item = heap[from]
      heap[from] = heap[to]
      heap[to] = item
    }
    const action = heap.length < k ? '插入' : score > heap[0].score ? '替换' : '跳过'
    const cutoff = heap[0]?.score
    if (action === '插入') {
      heap.push({ id, score })
      let i = heap.length-1
      while (i > 0) {
        const parent = Math.floor((i-1)/2)
        if (heap[parent].score <= heap[i].score) break
        swap(i, parent)
        i = parent
      }
    } else if (action === '替换') {
      heap[0] = { id, score }
      let i = 0
      while (2*i+1 < heap.length) {
        let child = 2*i+1
        if (child+1 < heap.length && heap[child+1].score < heap[child].score) child++
        if (heap[i].score <= heap[child].score) break
        swap(i, child)
        i = child
      }
    }
    return { heap: [...heap], action, cutoff, swaps, score }
  })
}

export type HeapFrame = ReturnType<typeof heapTrace>[number]
