import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import { sdkNodes, sdkPaths, sdkPath } from '../../shared/ai/sdkLesson.js'
import { sdkDefaults as base, sdkExperiment } from '../../shared/ai/sdkState.js'
import { gradeRun, protocolRun, sessionRun, toolRun } from '../../shared/ai/sdkLab.js'
import { prepareSdk, sdkContext } from '../src/sdkTutor.js'

const article = { path:sdkPath, title:'AI SDK', description:'教程', category:'AI', sections:[] }

test('SDK nodes and tutors resolve the same reviewed snapshots, including Day 11 comparisons', async () => {
  assert.equal(new Set(sdkNodes.map(n => n.anchor)).size,sdkNodes.length)
  for (const { nodes } of sdkPaths) {
    assert.equal(new Set(nodes.map(n => n.lane + n.column)).size,nodes.length)
    for (const node of nodes) {
      assert.ok(node.counter && node.tip.answer && node.steps[node.tip.step])
      for (const [step, item] of node.steps.entries()) {
        const file = item.file.startsWith('day11/') ? 'streaming/' + item.file.slice(6) : 'sdk/' + item.file
        const text = (await readFile(new URL('../../pages/posts/ai/' + file + '.txt',import.meta.url),'utf8')).trimEnd()
        assert.doesNotMatch(text,/sk-[\w-]{12,}|\/Users\//)
        const rows = text.split('\n')
        assert.ok(item.start >= 1 && item.start <= item.end && item.end <= rows.length,item.file+' '+item.label)
        const request = { node:node.id, technical:true, step, line:item.start, experiment:base }
        const lesson = await prepareSdk(article,request)
        assert.equal(lesson?.position.location,item.file + '#' + item.start)
        assert.ok(lesson?.reading.lesson?.prompt.includes(JSON.stringify(rows[item.start-1])))
        assert.equal(await prepareSdk(article,{ ...request, line:rows.length+1 }),undefined)
      }
    }
  }
  assert.throws(() => sdkContext.parse({ node:'lookup', technical:false, step:0, line:15, experiment:base }))
  assert.throws(() => sdkExperiment.parse({ ...base, file:'fake' }))
})

test('protocol distinguishes raw SSE, UI data, status codes and regeneration', () => {
  assert.equal(protocolRun({ ...base, frame:5 }).bubble,'你好青梧')
  assert.equal(protocolRun({ ...base, protocol:'直接接 useChat' }).bubble,'')
  assert.equal(protocolRun({ ...base, failure:'上游 401' }).http,200)
  assert.equal(protocolRun({ ...base, failure:'上游 401', protocol:'手写 SSE' }).http,502)
  assert.match(protocolRun({ ...base, failure:'重做失败' }).bubble,/旧答复/)
})

test('tool validates before filtering, preserving empty results and real question order', () => {
  assert.deepEqual(toolRun({ ...base, count:2 }).result?.map(q => q.id),['react-m-01','react-m-02'])
  assert.deepEqual(toolRun({ ...base, topic:'engineering', difficulty:'hard' }).result,[])
  assert.equal(toolRun({ ...base, count:10 }).result,undefined)
  assert.equal(toolRun({ ...base, difficulty:'expert' }).calls,1)
  assert.equal(toolRun(base).calls,2)
})

test('grading rejects partial results and only corrects output errors', () => {
  assert.equal(gradeRun(base).score,49)
  assert.equal(gradeRun({ ...base, levels:['clear','partial','partial','clear'] }).score,74)
  for (const output of ['输出截断','缺少字段','非法等级'] as const) {
    assert.equal(gradeRun({ ...base,output }).score,undefined)
    assert.equal(gradeRun({ ...base,output,retried:true }).score,49)
  }
  assert.equal(gradeRun({ ...base,output:'网络异常',retried:true }).score,undefined)
})

test('session separates confirmation from durability and demonstrates an unguarded overwrite', () => {
  const dropped = sessionRun({ ...base,finish:'回执丢失',refreshed:true })
  assert.equal(dropped.receipt,false)
  const submitted = sessionRun({ ...base,stage:2 })
  assert.equal(submitted.receipt,false)
  assert.equal(submitted.revision,5)
  assert.equal(sessionRun({ ...base,stage:1 }).revision,4)
  assert.deepEqual([0,1,2,3].map(historyIndex => sessionRun({ ...base,historyIndex }).pending.length),[1,3,3,5])
  assert.equal(dropped.reload,'A 的答复 · v5')
  assert.equal(sessionRun({ ...base,finish:'提交前停止',refreshed:true }).reload,'原有历史 · v4')
  assert.equal(sessionRun({ ...base,finish:'B 先提交' }).a,'stale_chat')
  assert.equal(sessionRun({ ...base,finish:'B 先提交',lock:false }).saved,'A 的答复')
  assert.equal(sessionRun({ ...base,duration:31 }).timeout,'保存超时')
})
