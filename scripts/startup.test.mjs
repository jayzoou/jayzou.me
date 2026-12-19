import assert from 'node:assert/strict'
import test from 'node:test'
import { startupAssets } from './lib/startup.mjs'

const manifest = {
  home: { file: 'home.js', isEntry: true, imports: ['common'] },
  post: { file: 'post.js', isEntry: true, imports: ['reader', 'common'] },
  reader: { file: 'reader.js', imports: ['common'], css: ['math.css'] },
  common: { file: 'main.js', imports: ['vendor'], dynamicImports: ['reader'], css: ['global.css'] },
  vendor: { file: 'react.js', css: ['global.css'] },
}
const pages = { 'src/main.tsx': { file: 'main.js' }, 'home.mdx': {}, 'post.mdx': {} }
const gzip = file => ({ 'home.js': 10, 'post.js': 12, 'main.js': 50, 'react.js': 70, 'global.css': 5 })[file]

test('startup counts the largest bootstrap and shared dependencies once, excluding reader-only assets', () => {
  assert.deepEqual(startupAssets(manifest, pages, gzip), { js: 132, css: 5, documents: ['home.mdx', 'post.mdx'] })
})

test('a missing page entry or disconnected entry cannot silently lower the budget measurement', () => {
  assert.throws(() => startupAssets(manifest, { ...pages, 'missing.mdx': {} }, gzip), /one hydration entry/)
  assert.throws(() => startupAssets({ ...manifest, home: { ...manifest.home, imports: [] } }, pages, gzip), /shared site entry/)
})
