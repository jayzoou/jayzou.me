import { resolve } from 'node:path'
import { build, type Plugin } from 'vite'

// The preview has an opaque origin, so it needs its own self-contained React DOM.
export function reactPreview(): Plugin {
  const id = 'virtual:react-preview'
  return {
    name: 'react-preview',
    resolveId(name) { if (name === id) return '\0' + id },
    async load(name, options) {
      if (name !== '\0' + id) return
      if (options?.ssr) return 'export default ""'
      const entry = resolve('src/component/posts/react-for-vue/play/frame.ts')
      this.addWatchFile(entry)
      const result = await build({
        configFile: false,
        publicDir: false,
        logLevel: 'error',
        define: { 'process.env.NODE_ENV': '"production"' },
        build: {
          target: 'es2022', write: false, manifest: false,
          rollupOptions: { input: entry, output: { format: 'iife', inlineDynamicImports: true } },
        },
      })
      if (!('output' in result) || result.output.length !== 1 || result.output[0].type !== 'chunk') {
        throw new Error('Expected one standalone React preview script')
      }
      return 'export default ' + JSON.stringify(result.output[0].code)
    },
  }
}
