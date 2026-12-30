import assert from 'node:assert/strict'
import { engineeringReply } from '../../server/src/engineering.ts'
import { crossFacts } from '../../shared/ai/crossReferenceStudy.ts'
import { example, holdout } from './comparison-cases.mjs'
import { retrieve } from '../../server/src/retrieval.ts'
import { decisionCard } from '../../shared/ai/contracts.ts'
import { compileDecisions } from './engineering.mjs'
import { readFileSync } from 'node:fs'

export function evaluateDecisions(knowledge) {
  const cases = [
    ['为什么改语序识别？', 'order', '历史实验', /有哪些 RAG 相关文章？.*RAG 有哪些相关文章？.*0\/1 变为 0\/0.*同一章节/],
    ['Jay 怎么发现阿橘多调了一次模型？', 'order', '历史实验', /本机.*替身/],
    ['Jay 怎么排查 RAG 找错文章？', 'ranking', '历史实验', /测试例词.*重复问句.*第二名/s],
    ['阿橘查询文章用向量数据库吗？', 'site', '本站实现', /没有使用向量数据库.*倒排索引与 BM25/],
    ['RAG 教程如何存向量？', 'tutorial', '教程示例', /PostgreSQL.*pgvector.*chunks\.embedding.*1024/],
    ['阿橘为什么不用向量数据库？', 'site', '本站实现', /没有披露/],
    ['调研台为什么显示四个？', 'candidates', '历史实验', /4 个候选.*7 个条目.*不能推断整个仓库/s],
    ['有了通用 Agent 为什么还需要调研台？', 'agent', '一般建议', /接续.*权限.*自写一侧/s],
    ['Jay 对比全文和检索后怎么选？', 'context', '一般建议', /阅读权限.*7,200、694、1,344.*不保证/s],
    ['采样率答错后，Jay 为何没再补查？', 'sampling', '历史实验', /100%.*10%.*210.*420/],
    ['阿橘补查实验当时多答对几题？', 'crossResults', '历史实验', /多答全 4 题.*固定分解.*1、3、7.*5 题/s],
    ['模型判断比固定查找好在哪里？', 'crossReplay', '历史实验', /没观察到.*7 次决策.*逐题相同/s],
    ['既然补查能找到更多依据，为什么默认关闭？', 'crossDefault', '本站实现', /默认关闭.*替身.*7 次全部超时/s],
  ]
  for (const [question, id, kind, expected] of cases) {
    const reply = engineeringReply(knowledge, question)
    const card = decisionCard.parse(reply?.card)
    assert.equal(card.id, id, question)
    assert.equal(card.kind, kind, question)
    if (id.startsWith('cross')) {
      assert.equal(card.path, '/projects/')
      for (const item of card.evidence) assert.deepEqual(item, Object.values(crossFacts).find(f => f.anchor === item.anchor))
    } else {
      const context = { previousDecision: { id: 'crossDefault', version: knowledge.version } }
      assert.equal(engineeringReply(knowledge, question, context)?.card?.id, id, question)
    }
    assert.equal(card.version, knowledge.version)
    assert.match(reply.text, expected)
    assert.ok(card.alternatives.every(option => option.id !== id))
    for (const alternative of card.alternatives) {
      const replacement = engineeringReply(knowledge, question, { correction: { id: alternative.id, version: card.version } })
      assert.deepEqual(replacement.card.evidence[0], alternative.preview)
      assert.equal(replacement.card.path, alternative.path)
    }
  }

  const plain = structuredClone(knowledge)
  for (const article of plain.articles) delete article.decisions
  const indexed = JSON.stringify(plain.articles)
  for (const item of [example, ...holdout]) {
    assert.ok(!indexed.includes(item.question) && !indexed.includes(item.excerpt), item.question)
  }
  for (const item of Object.values(crossFacts)) assert.ok(!indexed.includes(item.quote), item.label)
  for (const q of ['RAG 是什么？', '为什么入库和检索要用同一个 embedding 模型？', '什么是闭包？']) {
    assert.equal(engineeringReply(knowledge, q, { previousDecision: { id: 'crossDefault', version: knowledge.version } }), undefined)
    assert.deepEqual(retrieve(knowledge, q), retrieve(plain, q), q)
  }

  const question = 'RAG 是什么？'
  const tutorial = '/posts/ai/rag-knowledge-base/'
  const article = knowledge.articles.find(a => a.path.endsWith('/aju-article-lookup/'))
  const table = article.decisions.find(item => item.id === 'order').evidence[0].quote
  const first = retrieve(knowledge, question)[0]
  assert.equal(first.path, tutorial)
  assert.match(first.excerpt, /RAG 让 AI 先查资料再回答/)
  const measured = article.sections.find(section => section.anchor === 'heading-2')
  assert.ok(!measured.text.includes(question))
  // Observe the counterfactual without requiring future ranking algorithms to fail.
  const copy = structuredClone(knowledge)
  copy.articles.find(a => a.path === article.path).sections.find(s => s.anchor === measured.anchor).text += '\n' + table
  const rank = retrieve(copy, question).findIndex(item => item.path === tutorial)
  console.log('Engineering cases:', cases.length, 'RAG tutorial rank 1, with excluded rows restored:', rank < 0 ? 'outside top results' : rank + 1)

  const html = route => readFileSync(new URL(`../../dist${route}index.html`, import.meta.url), 'utf8')
  assert.throws(() => compileDecisions(knowledge.articles.filter(a => a.path !== tutorial), html), /Missing published/)
  assert.throws(() => compileDecisions(knowledge.articles, route => route === '/projects/' ? '' : html(route)), /project links/)
  for (const item of Object.values(crossFacts)) {
    const edited = html('/projects/').replace(item.quote, '证据撤下')
    assert.throws(() => compileDecisions(knowledge.articles, route => route === '/projects/' ? edited : html(route)), /project evidence/)
  }
  const stale = structuredClone(knowledge)
  stale.articles.find(a => a.path === article.path).sections.find(s => s.anchor === 'heading-3').text = '原始记录已撤下'
  assert.throws(() => compileDecisions(stale.articles, html), /Missing decision evidence/)
  assert.match(engineeringReply(stale, cases[2][0]).text, /无法核实/)
}
