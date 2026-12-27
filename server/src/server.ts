import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { serve } from '@hono/node-server'
import { readConfig } from './config.js'
import { KnowledgeStore, loadKnowledgeIndex, loadProfile } from './knowledge.js'
import { createApp } from './app.js'
import { publisherPublicKey } from './presenceKey.js'
import { createMusicReader, mediaControlPath } from './neteaseMusic.js'
import { watchBlogWriting } from './blogWriting.js'
import { deployingActive, testingActive } from './deskTasks.js'
import { createRestReader } from './catRest.js'
import { createWeatherReader } from './deskWeather.js'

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
const writing = config.presenceFolder && process.env.BLOG_WRITING !== 'false'
  ? watchBlogWriting(resolve('pages/posts'), index.shards.flatMap(shard => shard.paths)) : undefined
const tasks = process.env.BLOG_TASKS !== 'false'
const deployFlag = config.presenceFolder ? resolve('build/.deploying') : '/srv/jayzou/.deploying'
const release = new URL('../../release.json', import.meta.url)
const releaseId: unknown = existsSync(release) ? JSON.parse(readFileSync(release, 'utf8')).id : undefined
const app = createApp({ knowledge, profile }, config, undefined, undefined, {
  releaseId: typeof releaseId === 'string' ? releaseId : undefined,
  weather: process.env.DESK_WEATHER === 'false' ? undefined : createWeatherReader(),
  music: music ? createMusicReader(music) : undefined, writing: writing?.read,
  testing: tasks && config.presenceFolder ? () => testingActive(resolve('build/.desk-tests')) : undefined,
  deploying: tasks ? () => deployingActive(deployFlag) : undefined,
  rest: config.presenceFolder && process.platform === 'darwin' && process.env.CAT_REST !== 'false'
    ? createRestReader().read : undefined,
})
const server = serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, info => {
  console.log(`Jay Zou API http://${config.HOST}:${info.port} — ${knowledge.articleCount} articles (${knowledge.version})`)
})
function shutdown() {
  writing?.close()
  const timeout = setTimeout(() => process.exit(1), 5000)
  timeout.unref()
  server.close(() => { clearTimeout(timeout); process.exit(0) })
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
