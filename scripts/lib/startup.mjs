// One document executes one entry. Count common static dependencies once,
// then include the largest per-document bootstrap. Ignore lazy imports.
export function startupAssets(manifest, pages, gzip) {
  const entries = Object.keys(manifest).filter(key => manifest[key].isEntry)
  const documents = Object.keys(pages).filter(key => key.endsWith('.mdx'))
  if (!entries.length || entries.length !== documents.length) throw Error('Expected one hydration entry per MDX page')
  const graphs = entries.map(entry => {
    const seen = new Set()
    function collect(key) {
      if (seen.has(key)) return
      seen.add(key)
      for (const dependency of manifest[key].imports ?? []) collect(dependency)
    }
    collect(entry)
    return seen
  })
  const common = [...graphs[0]].filter(key => graphs.every(graph => graph.has(key)))
  if (!common.some(key => manifest[key].file === pages['src/main.tsx'].file)) throw Error('Missing shared site entry')
  const css = new Set(common.flatMap(key => manifest[key].css ?? []))
  const largestEntry = Math.max(...entries.map(key => gzip(manifest[key].file)))
  const js = common.filter(key => !entries.includes(key)).reduce((sum, key) => sum + gzip(manifest[key].file), largestEntry)
  return { js, css: [...css].reduce((sum, file) => sum + gzip(file), 0), documents }
}
