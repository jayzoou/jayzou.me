import { articleRedirects, migrationScript } from './scripts/article-redirects.ts'
import { articleTrace } from './scripts/article-trace.ts'
import { lessonSource } from './scripts/lesson-source.ts'
import { reactPreview } from './scripts/react-preview.ts'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import mdx from "@mdx-js/rollup";
import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import rehypeKatex from 'rehype-katex'
import rehypeShiki from '@shikijs/rehype'
import rehypeHeadings from './scripts/rehype-headings.ts'
import rehypeArticleTables from './scripts/rehype-article-tables.ts'
import rehypeMathStyles from './scripts/rehype-math-styles.ts'
import rehypeImages from './scripts/rehype-images.ts'
import UnoCSS from "unocss/vite";

// vite-react-static reads this extension from the resolved Vite config.
interface StaticSiteConfig extends UserConfig {
  staticOptions: { script: 'defer' | 'async' }
}

export default defineConfig(({ mode }) => {
const env = loadEnv(mode, process.cwd(), '')
const proxy = { '/api': { target: env.AI_PROXY_TARGET || 'http://127.0.0.1:8787', changeOrigin: true } }
const trace = articleTrace()
const config: StaticSiteConfig = {
  base: "/",
  build: { target: 'es2022', manifest: true },
  plugins: [
    lessonSource(),
    reactPreview(),
    {
      name: 'vue-lesson-examples',
      resolveId(id) { if (id === 'virtual:vue-examples') return '\0virtual:vue-examples' },
      async load(id) {
        if (id !== '\0virtual:vue-examples') return
        const { compileTemplate } = await import('vue/compiler-sfc')
        const examples = ['阿橘汽水', '{{ name }}'].map(label => {
          const source = '<div><b>' + label + '</b><span>¥{{ total }}</span></div>'
          const { code, errors } = compileTemplate({ source, filename: 'Order.vue', id: 'order' })
          if (errors.length) throw new Error(errors.join('\n'))
          return code
        })
        return 'export default ' + JSON.stringify(examples)
      },
    },
    {
      name: 'page-modules',
      resolveId(id) { if (id === 'virtual:pages') return '\0virtual:pages' },
      load(id, options) {
        if (id !== '\0virtual:pages') return
        return options?.ssr
          ? "export { default as staticArticleLayout } from '/src/component/ArticleLayout'; export const eagerPages = import.meta.glob('/pages/**/*.mdx', { eager: true }); export const lazyPages = {}"
          : "export const staticArticleLayout = undefined; export const eagerPages = {}; export const lazyPages = import.meta.glob('/pages/**/*.mdx')"
      },
    },
    {
      name: 'static-directory-preview',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = req.url?.split('?')[0].replace(/\/$/, '')
          const target = pathname && articleRedirects.get(pathname)
          if (!target || !pathname) return next()
          const migration = migrationScript(pathname, target)
          if (migration) {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
            res.end(`<!doctype html><meta charset="utf-8">${migration}<meta http-equiv="refresh" content="0; url=${target}">`)
            return
          }
          res.writeHead(308, { Location: target })
          res.end()
        })
      },
      configurePreviewServer(server) {
        const dist = path.resolve(server.config.root, server.config.build.outDir)
        server.middlewares.use((req, res, next) => {
          if (!req.url || !['GET', 'HEAD'].includes(req.method || '')) return next()
          try {
            const url = new URL(req.url, 'http://localhost')
            const index = path.resolve(dist, `.${decodeURIComponent(url.pathname)}`, 'index.html')
            if (index.startsWith(`${dist}${path.sep}`) && existsSync(index) && !url.pathname.endsWith('/')) {
              // Match directory-based static hosting instead of falling back to the home page.
              res.writeHead(308, { Location: `${url.pathname}/${url.search}` })
              res.end()
              return
            }
          } catch {
            res.statusCode = 400
            res.end('Invalid URL')
            return
          }
          next()
        })
      },
    },
    react(),
    UnoCSS(),
    mdx({
      jsxImportSource: "react",
      providerImportSource: "@mdx-js/react",
      remarkPlugins: [remarkGfm, remarkMath],
      rehypePlugins: [
        trace.before,
        rehypeKatex,
        rehypeMathStyles,
        [rehypeShiki, {
          theme: 'vesper',
          addLanguageClass: true,
          fallbackLanguage: 'text',
          colorReplacements: {
            '#101010': 'var(--color-code-bg)',
            '#fff': '#e4e1dc',
            '#ffff': '#e4e1dc',
            '#8b8b8b94': '#94918b',
            '#00000050': '#94918b',
            '#65737e': '#94918b',
          },
        }],
        rehypeHeadings,
        rehypeArticleTables,
        rehypeImages,
        trace.after,
      ],
    }),
    trace.plugin,
  ],
  server: {
    // Preserve Vite's default denies and keep the local usage ledger and journals private.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '*.sqlite*', '*.db*'] },
    watch: { ignored: ['**/*.sqlite*', '**/*.db*'] },
    proxy,
    host: "0.0.0.0",
    port: 5000,
    // Let Vite use the actual listening port if 5000 is occupied.
    hmr: {
      protocol: 'ws',
    },
    // Reject arbitrary Host headers (DNS rebinding) while keeping local and Replit previews working.
    allowedHosts: ['localhost', '127.0.0.1', '.replit.dev', '.repl.co', '.replit.app'],
  },
  preview: {
    proxy,
    host: "0.0.0.0",
    port: 5000,
  },
  staticOptions: {
    script: "defer",
  },
};

return config
});
