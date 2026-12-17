import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import { agentNodes, agentPaths, agentPath } from '../../shared/ai/agentLesson.js'
import { agentDefaults as base, agentExperiment } from '../../shared/ai/agentState.js'
import { timeline, replay, reportRun, toolRoute, probe, messagePairs } from '../../shared/ai/agentLab.js'
import { prepareAgent, agentContext } from '../src/agentTutor.js'

const article = { path:agentPath, title:'Agent', description:'教程', category:'AI', sections:[] }

test('Agent tutor resolves all reviewed snapshots and both workflow comparisons', async () => {
  assert.equal(new Set(agentNodes.map(n => n.anchor)).size,agentNodes.length)
  for (const { nodes } of agentPaths) {
    assert.equal(new Set(nodes.map(n => n.lane + n.column)).size,nodes.length)
    for (const node of nodes) {
      assert.ok(node.counter && node.tip.answer && node.steps[node.tip.step])
      for (const [step, item] of node.steps.entries()) {
        const file = item.file.startsWith('coach/') ? 'sdk/' + item.file.slice(6) : 'agent/' + item.file
        const text = (await readFile(new URL('../../pages/posts/ai/' + file + '.txt',import.meta.url),'utf8')).trimEnd()
        assert.doesNotMatch(text,/sk-[\w-]{12,}|\/Users\//)
        const rows = text.split('\n')
        assert.ok(item.start >= 1 && item.start <= item.end && item.end <= rows.length,item.file+' '+item.label)
        const request = { node:node.id, technical:true, step, line:item.start, experiment:base }
        const lesson = await prepareAgent(article,request)
        assert.equal(lesson?.position.location,item.file + '#' + item.start)
        assert.ok(lesson?.reading.lesson?.prompt.includes(JSON.stringify(rows[item.start-1])))
        assert.equal(await prepareAgent(article,{ ...request, line:rows.length+1 }),undefined)
      }
    }
  }
  assert.throws(() => agentContext.parse({ node:'lookup', technical:false, step:0, line:15, experiment:base }))
  assert.throws(() => agentExperiment.parse({ ...base, file:'fake' }))
})

test('Agent replay distinguishes tool proposals, outcomes, unknown usage and final text', () => {
  const final=timeline(1).at(-1)!
  assert.deepEqual([final.step,final.tools,final.tokens,final.evidence.length],[3,6,2891,6])
  assert.equal(timeline(2).at(-1)?.evidence[0]?.path,'Button.tsx')
  assert.equal(timeline(7).at(-1)?.tokens,null)
  assert.equal(timeline(5).at(-1)?.status,'completed')
  assert.equal(timeline(6).at(-1)?.status,'cancelled')
  assert.equal(timeline(4).at(-1)?.tokens,9000)
  const limited=replay(base,true).current
  assert.deepEqual([limited.status,limited.requests.length,limited.tools],['max_steps',4,2])
  assert.equal(replay({...base,max:3},true).current.status,'completed')
  assert.equal(replay({...base,budget:1000},true).current.status,'token_budget')
  assert.equal(probe({...base,cancel:true}).canContinue,false)
  assert.equal(probe(base).result,'TOOL_TIMEOUT')
  assert.equal(messagePairs({...base,pair:3}).results.length,1)
})

test('Agent routing and citation checks expose incomplete or misleading results', () => {
  assert.equal(toolRoute({...base,tool:2,allowed:3}).output,'UNKNOWN_TOOL')
  assert.equal(toolRoute({...base,visible:0}).hop,0)
  assert.match(JSON.stringify(toolRoute({...base,fixture:1,tool:0}).output),/INVALID_PACKAGE_JSON/)
  assert.deepEqual(reportRun(base).problems,[])
  assert.equal(reportRun(base).evidence.length,1)
  assert.match(reportRun({...base,report:10}).draft ?? '',/54/)
  assert.deepEqual(reportRun({...base,edit:2}).problems,['引用不存在的证据'])
  assert.deepEqual(reportRun({...base,edit:3}).problems,[])
  assert.ok(reportRun({...base,edit:3}).warning)
  assert.deepEqual(reportRun({...base,report:10,edit:4}).problems,['没有声明扫描截断'])
})
