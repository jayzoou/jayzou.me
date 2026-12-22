import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const project = fileURLToPath(new URL('../', import.meta.url))

export default defineConfig(({ isPreview }) => ({
  plugins: [react()],
  publicDir: false,
  cacheDir: '../node_modules/.vite-learn',
  appType: isPreview ? 'mpa' : 'spa',
  server: {
    host: '127.0.0.1', port: 5186, strictPort: true,
    fs: { allow: ['learn', 'shared/ai', 'shared/experiments', 'shared/brand', 'node_modules'].map(dir => project + dir) },
  },
  preview: { host: '127.0.0.1', port: 4186, strictPort: true },
  build: { outDir: '../build/learn', emptyOutDir: true, cssCodeSplit: false, target: 'es2022' },
}))
