import { relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const project = fileURLToPath(new URL('../', import.meta.url))

const examples = new Set([
  'coachExample.json', 'evidence.json', 'rehearsal.json', 'research.json', 'retrieval.json',
  'transfer.json', 'transferSamples.json', 'practice/bank.json',
])

// Apply to both browser and prerender builds, including raw and URL imports.
const publicInputs: Plugin = {
  name: 'learn-public-inputs',
  enforce: 'pre',
  load(id) {
    const file = id.split('?')[0]
    if (!isAbsolute(file) || file.includes('/node_modules/')) return
    const path = relative(project, file)
    if (path === 'learn/index.html') return
    if (path.startsWith('learn/src/') && examples.has(path.slice('learn/src/'.length))) return
    if (/^(learn\/src|shared\/(ai|brand|experiments))\/.+\.(tsx?|css|svg)$/.test(path)) return
    throw Error('公开版引用了未核对的来源，请检查导入边界')
  },
}

export default defineConfig(({ isPreview, mode }) => ({
  ...(mode === 'public' && { envDir: false, envPrefix: [] }),
  define: { __LEARN_PUBLIC__: mode === 'public' },
  plugins: [react(), mode === 'public' && publicInputs],
  publicDir: false,
  cacheDir: '../node_modules/.vite-learn',
  appType: isPreview ? 'mpa' : 'spa',
  server: {
    host: '127.0.0.1', port: 5186, strictPort: true,
    fs: { allow: ['learn', 'shared/ai', 'shared/experiments', 'shared/brand', 'node_modules'].map(dir => project + dir) },
  },
  preview: { host: '127.0.0.1', port: 4186, strictPort: true },
  build: { outDir: mode === 'public' ? '../build/learn-public' : '../build/learn', emptyOutDir: true, cssCodeSplit: false, target: 'es2022' },
}))
