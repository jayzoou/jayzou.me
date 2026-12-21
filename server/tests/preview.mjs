import { dirname } from 'node:path'
import { serve } from '@hono/node-server'
import { createApp } from '../../build/api/server/src/app.js'
import { readConfig } from '../../build/api/server/src/config.js'
import { KnowledgeStore, loadKnowledgeIndex, loadProfile } from '../../build/api/server/src/knowledge.js'
import { createFixtureService } from './fixture.ts'

const { PORT, ALLOWED_ORIGINS, KNOWLEDGE_FILE, PROFILE_FILE } = process.env
const config = readConfig({ NODE_ENV: 'production', PORT, ALLOWED_ORIGINS, BAILIAN_API_KEY: 'fixture',
  AI_USAGE_DB: ':memory:', AI_SESSION_RPM: '100', AI_IP_RPM: '10000', AI_API_IP_RPM: '10000', AI_IP_DAILY: '10000' })
const index = await loadKnowledgeIndex(KNOWLEDGE_FILE, true)
const knowledge = new KnowledgeStore(index, dirname(KNOWLEDGE_FILE))
const profile = await loadProfile(PROFILE_FILE)
const app = createApp({ knowledge, profile }, config, createFixtureService({ knowledge, profile, delayMs: 25 }), async () => [])
serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT })
