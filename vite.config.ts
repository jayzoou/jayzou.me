import { articleRedirects, migrationScript } from './scripts/article-redirects.ts'
import { articleTrace } from './scripts/article-trace.ts'
import { lessonSource } from './scripts/lesson-source.ts'
import { reactPreview } from './scripts/react-preview.ts'
import { recentArticles } from './scripts/recent-articles.ts'
import { articleFeed, feedLink } from './scripts/article-feed.ts'
import { feedPath } from './src/lib/pageRoutes.ts'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import { publicActivityHeader } from './shared/activity.ts'
import react from "@vitejs/plugin-react";
import assetTally from 'assettally/vite'
import mdx from "@mdx-js/rollup";
import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import rehypeKatex from 'rehype-katex'
import rehypeShiki from '@shikijs/rehype'
import rehypeHeadings from './scripts/rehype-headings.ts'
import rehypeReading from './scripts/rehype-reading.ts'
import rehypeArticleTables from './scripts/rehype-article-tables.ts'
import rehypeMathStyles from './scripts/rehype-math-styles.ts'
import rehypeImages from './scripts/rehype-images.ts'
import UnoCSS from "unocss/vite";

export default defineConfig(({ mode, command, isSsrBuild, isPreview }) => {
const env = loadEnv(mode, process.cwd(), '')
const deskMarkers = ['**/build/.desk-tests/**', '**/build/.deploying']
const proxy: Record<string, ProxyOptions> = { '/api': {
  target: env.AI_PROXY_TARGET || 'http://127.0.0.1:8787', changeOrigin: true,
  configure(proxyServer) {
    proxyServer.on('proxyReq', (outgoing, request) => {
      // Mark non-local requests before the API sends any snapshot or stream bytes.
      const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress || '')
      if (!local || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.headers.host || '')) {
        outgoing.setHeader(publicActivityHeader, '1')
      }
    })
  },
} }
const trace = articleTrace()
return {
  appType: isPreview ? 'mpa' : 'spa',
  base: "/",
  build: { target: 'es2022', manifest: true },
  plugins: [
    recentArticles(),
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
      name: 'static-directory-preview',
      transformIndexHtml(html) {
        return command === 'serve' ? html.replace('</head>', feedLink + '</head>') : html
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const pathname = req.url?.split('?')[0].replace(/\/$/, '')
          if (pathname === feedPath) {
            res.writeHead(200, { 'Content-Type': 'application/rss+xml; charset=utf-8' })
            res.end(articleFeed())
            return
          }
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
    // Run AssetTally once in the client build so it can optimize the final SidePages HTML.
    command === 'build' && !isSsrBuild && assetTally({ report: 'detailed' }),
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
        rehypeReading,
      ],
    }),
    trace.plugin,
  ],
  server: {
    // Keep the local ledger and desk markers out of file responses and HMR.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '*.sqlite*', '*.db*', ...deskMarkers] },
    watch: { ignored: ['**/*.sqlite*', '**/*.db*', ...deskMarkers] },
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
}
})
