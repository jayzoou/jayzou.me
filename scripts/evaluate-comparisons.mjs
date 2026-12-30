// Explicit local evaluation only. Never read production credentials or send data to a remote provider.
import { Budget, openLedger } from '../server/src/budget.ts'
import { readConfig } from '../server/src/config.ts'
import { KnowledgeStore, loadKnowledgeIndex, loadProfile } from '../server/src/knowledge.ts'
import { createLiveService } from '../server/src/llm.ts'
import { evaluateComparisons, gate } from './lib/evaluate-comparisons.mjs'

const model = process.argv[2]
if (!model) throw Error('Pass the model ID of a local OpenAI-compatible server on 127.0.0.1:39322.')
const root = new URL('../build/api/server/data/', import.meta.url)
const store = new KnowledgeStore(await loadKnowledgeIndex(new URL('knowledge.json', root), true), root)
const context = { knowledge: store, profile: await loadProfile(new URL('profile.json', root)) }
const snapshot = await store.snapshot()
const config = readConfig({ NODE_ENV: 'test', BAILIAN_BASE_URL: 'http://127.0.0.1:39322/v1',
  BAILIAN_MODEL: model, BAILIAN_API_KEY: 'local', AI_USAGE_DB: ':memory:', AI_SESSION_RPM: '16' })
const db = openLedger(':memory:')
const budget = new Budget(db, config)
const live = createLiveService(context, config, (input, init) => fetch(input, { ...init, redirect: 'error' }))
async function review(prompt, signal) {
  const turn = budget.admit({ ip: 'local', visitor: 'evaluation' }, 'chat')
  if (!turn) throw Error('Local quota exhausted')
  const release = () => turn.release()
  signal.addEventListener('abort', release, { once: true })
  try { return await live(turn).reviewGap(prompt, signal) }
  finally {
    signal.removeEventListener('abort', release)
    release()
  }
}
try {
  // Load the local model before measuring individual decisions.
  await review('请只回答 stop', AbortSignal.timeout(60000))
  const rows = await evaluateComparisons(snapshot, { prices: config, signal: new AbortController().signal, review })
  console.log(JSON.stringify({ snapshot: snapshot.version, gate: gate(rows), rows }, null, 2))
} finally { db.close() }
