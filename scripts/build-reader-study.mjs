import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// One offline file. No site plugins, public assets, telemetry or external scripts.
const result = await build({
  configFile: false, publicDir: false, logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false,
    lib: { entry: 'scripts/reader-study/main.tsx', formats: ['iife'], name: 'ReaderStudy' },
  },
})
const chunk = [result].flat().flatMap(r => r.output).find(c => c.type === 'chunk')
const css = await readFile('scripts/reader-study/style.css', 'utf8')
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>阿橘 · 首次使用观察</title><style>${css}</style></head>
<body><main></main><script>${chunk.code.replaceAll(/<\/script/gi, '<\\/script')}</script></body></html>`
if (process.argv.includes('--stdout')) process.stdout.write(html)
else {
  await mkdir('build', { recursive: true })
  await writeFile('build/reader-study.html', html)
  console.log('本地打开 build/reader-study.html。主持手册见 docs/aju-reader-study.md')
}
