const subjects = ['React', 'Rust', 'Redux', 'Router', 'Redis', 'JS', 'Relay', 'Vue', 'CSS', 'HTML']

export function title(id: number) {
  return subjects[id % subjects.length] + ' · 笔记 ' + (id + 1)
}

export function matches(query: string) {
  const ids: number[] = []
  if (!query) return ids
  const prefix = query.toLowerCase()
  for (let id = 0; id < 10_000; id++) {
    if (title(id).toLowerCase().startsWith(prefix)) ids.push(id)
  }
  return ids
}

export function search(query: string) {
  const start = performance.now()
  const ids = matches(query)
  const { compare } = new Intl.Collator('en', { numeric: true })
  ids.sort((a, b) => compare(title(a), title(b)))
  return { ids, cost: performance.now() - start }
}
