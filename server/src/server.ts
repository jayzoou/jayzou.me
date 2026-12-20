import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { serve } from '@hono/node-server'
import { readConfig } from './config.js'
import { KnowledgeStore, loadKnowledgeIndex, loadProfile } from './knowledge.js'
import { createApp } from './app.js'
import { publisherPublicKey } from './presenceKey.js'
import { createMusicReader, mediaControlPath } from './neteaseMusic.js'

const dataDir = new URL('../data/', import.meta.url)
const config = readConfig({ CODEX_PRESENCE_PUBLIC_KEY: publisherPublicKey, ...process.env })
const knowledgePath = resolve(config.KNOWLEDGE_FILE ?? process.argv[2] ?? fileURLToPath(new URL('knowledge.json', dataDir)))
const profilePath = resolve(config.PROFILE_FILE ?? fileURLToPath(new URL('profile.json', dataDir)))
const [index, profile] = await Promise.all([
  loadKnowledgeIndex(knowledgePath, config.NODE_ENV === 'production'),
  loadProfile(profilePath),
])
const knowledge = new KnowledgeStore(index, dirname(knowledgePath))
const music = config.presenceFolder && process.env.NETEASE_MUSIC !== 'false' && mediaControlPath()
const app = createApp({ knowledge, profile }, config, undefined, undefined, music ? createMusicReader(music) : undefined)
const server = serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, info => {
  console.log(`Jay Zou API http://${config.HOST}:${info.port} — ${knowledge.articleCount} articles (${knowledge.version})`)
})
function shutdown() {
  const timeout = setTimeout(() => process.exit(1), 5000)
  timeout.unref()
  server.close(() => { clearTimeout(timeout); process.exit(0) })
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
