// Bump revision if editing the boundary rules without changing the window sizes.
export const passagePolicy = { revision: 1, size: 440, overlap: 80 } as const
const { size, overlap } = passagePolicy

export function passages(text: string) {
  const result: string[] = []
  let current = ''
  for (const block of text.split('\n')) {
    if (current && current.length + 1 + block.length > size) {
      result.push(current)
      current = ''
    }
    let start = 0
    for (; start + size < block.length; start += size - overlap) {
      result.push(block.slice(start, start + size))
    }
    current = current ? current + '\n' + block : block.slice(start)
  }
  if (current) result.push(current)
  return result
}
