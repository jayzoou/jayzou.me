import { readFileSync } from 'node:fs'
import { tsImport } from 'tsx/esm/api'
import { getArticle } from '../../src/content/catalog.ts'
import { projectPath, site as project } from '../../src/content/projects.ts'
import { parts } from '../../src/component/inside/inventory.ts'
import { ragNodes, ragPath, revision } from '../../shared/ai/rag.ts'
import { readConfig } from '../../server/src/config.ts'
import { lookupMeasurements, verifyCrossStudy } from './knowledge.mjs'

// Load the same public site descriptions as the API (NodeNext .js imports).
const { crossHost, crossRecords } = await tsImport('../../server/src/crossDecisions.ts', import.meta.url)
const { site } = await tsImport('../../shared/explore/site.ts', import.meta.url)

// These records travel with the article, outside the searchable sections and catalog fields.
export function compileDecisions(articles, htmlForRoute) {
  const records = new Map()
  function article(path) {
    const source = articles.find(a => a.path === path)
    if (!source || getArticle(path)?.status !== 'published') throw Error('Missing published decision source: ' + path)
    const entries = []
    records.set(path, entries)
    return (id, kind, title, answer, limit, evidence) => {
      entries.push({ id, kind, title, answer, limit, evidence: evidence.map(([label, number, quote]) => {
        const anchor = typeof number === 'number' ? 'heading-' + number : number
        const section = source.sections.find(s => s.anchor === anchor)
        // The table and site descriptions are validated separately below.
        if (id !== 'site' && (!section || (label !== '请求计数' && !section.text.includes(quote))))
          throw Error('Missing decision evidence: ' + id + ' → ' + path + '#' + anchor + ' ' + quote)
        return { label, anchor, quote }
      }) })
    }
  }

  const lookupPath = crossHost
  const lookup = article(lookupPath)
  const table = lookupMeasurements(htmlForRoute(lookupPath), 'heading-2')
  lookup('order', '历史实验', '语序与额外请求',
    '把 RAG 放在句首时，阿橘没认出读者只想找文章，多发了一次生成请求。Jay 补上了英文技术名在前的查找规则。\n\n本机开启生成，用替身计数。按「有哪些 RAG 相关文章？」和「RAG 有哪些相关文章？」的顺序，请求次数由 **0/1 变为 0/0**。两种问法仍指向同一篇 RAG 教程、同一章节。「RAG 是什么？」仍需 1 次。',
    '替身只记录测试请求，不能据此估算线上节省的费用。', [
      ['请求计数', 2, table.map(([q, before, after]) => q + '　' + before + ' → ' + after).join('\n')],
      ['原问题', 0, '连定位到的章节都一样。第一句，阿橘直接给了我链接。第二句，模型接口收到了一次请求。'],
      ['原因', 1, '把关键词挪到句首，程序没认出我只想找文章。'],
      ['测试环境', 2, '我打开了生成开关。站内检索、挑选原文、组装请求，都用博客自己的代码。最后把请求发出去时，才由替身接手。'],
      ['改动', 2, '我用同一份索引，每句话都新开一轮对话。然后补了一条规则，允许把英文技术名放在「有哪些」前面，原样再问一遍。'],
      ['复验', 2, '我还核对了前两句返回的文章网址和章节编号。要是程序改成一律回答「没找到」，前两行照样都是零次。'],
    ])
  lookup('ranking', '历史实验', '找错文章与评测污染',
    'Jay 重建索引后复跑旧题，发现测试例词写进初稿，原本应该搜不到的词命中了这篇文章。表格重复问句又抬高了词频，概念教程掉到第二名。当时只把第一名交给模型，真正的解释没有进去。\n\n他删除测试例词和摘要里的重复问句，保留读者能看到的表格，但从检索索引排除表格。复测时，概念解释重新进入了模型输入。',
    '替身只能核对送入的原文，不能证明模型会正确理解它。', [
      ['测试例词', 3, '我把这个例子连同关键词一起写进初稿。重新构建博客，站内检索竟然能搜到这个词了。'],
      ['排名变化', 3, '检索会给多次出现的关键词加分，表格里一口气写了三遍。这一次，阿橘只取了排名第一的片段交给模型。那段话把问题复述了一遍，真正解释概念的教程排在第二，模型根本没拿到。'],
      ['修复与复测', 3, '我删掉了那个只用来测试「没找到」的例词，也删掉了摘要里重复的问句。表格仍然留给读者看，导出站内索引时跳过这几行，保留前后的做法和结果。重新跑了一遍，交给模型的原文里又有了「RAG 让 AI 先查资料再回答」。'],
      ['限制', 3, '只会说「收到」的替身验不到这一步。'],
    ])

  const search = parts.find(p => p.id === 'bm25')
  if (!project.more.some(link => link.href === lookupPath) ||
      !htmlForRoute('/projects/').includes('id="' + projectPath(project.id).split('#')[1] + '"') ||
      !htmlForRoute('/inside/').includes('id="parts"') || !search?.answer.includes('倒排索引与 BM25') ||
      !search.answer.includes('没有使用向量数据库') || !site.rag.explanation.includes('没有使用向量数据库')) throw Error('Verify the public site search explanation and project links')
  lookup('site', '本站实现', '阿橘的文章检索',
    '阿橘查本站文章没有使用向量数据库。它按关键词匹配标题、简介、章节和正文。章节检索使用倒排索引与 BM25，明确找文章时可直接返回原文链接。',
    '这里只说明本站当前的查找路径。RAG 教程有自己独立的数据库。', [
      [site.rag.title, 'rag', site.rag.explanation], [search.title, search.id, search.answer],
    ])

  // Store alongside the existing site record, without adding a pseudo-article to search.
  verifyCrossStudy(htmlForRoute('/projects/'))
  if (readConfig({ AI_ENABLED: 'false' }).AI_CROSS_REFERENCE) throw Error('Update the published cross-reference default before export')
  records.get(lookupPath).push(...crossRecords)

  const full = article('/posts/ai/full-context-or-retrieval/')
  full('context', '一般建议', '全文与检索怎么选',
    'Jay 会先看阅读权限和提问频率。偶尔问几份能一起读的短资料，先试全文并保留出处。反复提问或权限不同，先限定可读范围，再对比全文与检索。\n\n这次三份资料、十道题，全文、固定检索、带核对和补查的每题输入中位数分别是 7,200、694、1,344 token。',
    '输入更短不保证响应更快。缓存、检索和重排都会影响耗时，这组数据也没有计入建库开销。', [
      ['选择条件', 4, '只有几份允许一起读的短资料，偶尔问一次，我会先跑全文，留下每个结论的原句。要反复问，或者只允许某个用户看其中两份，我会先划定能读的范围，再比较发全文和检索后再发的效果。'],
      ['实测', 4, '把同一批十道题都跑完，全文组每题输入的中位数为 7,200 个 token，固定检索为 694 个，带核对和补查的那组为 1,344 个。'],
      ['限制', 4, '这组数据只能用来估算这三份资料反复问答的输入量。'],
      ['耗时', 4, '检索还花时间生成向量、查候选、重排。'],
      ['开销', 4, '建库的开销没有算进上表。'],
    ])
  full('sampling', '历史实验', '采样率答错后怎么排查',
    '通用规定和客服例外都已召回，补查仍给出两个 10%。Jay 保留前五段，改为先逐个对象列条件和数值，再作答。模型这次分清了普通商城大促 100% 和客服工作台 10%，但引用被截断。把输出上限从 210 提到 420 后才写完。',
    '提高上限解决了这次截断，不能解释之前为什么套错默认值。', [
      ['复查', 2, '这次采样题已经拿到了通用规定和例外。继续搜之前，我决定换个办法。'],
      ['环境', 2, '用的都是本机 Qwen2.5-3B-Instruct-4bit，温度为 0，最终回答的输出上限为 210 个 token。'],
      ['尝试', 2, '程序拦下了这次改写，仍用原来的五段作答。于是又得到了两个 10%。'],
      ['改动', 3, '逐个对象抄出适用条件和相应数值，再下结论。'],
      ['结果', 3, '我保留这版提示，只把上限从 210 提到 420。模型实际生成了 243 个 token，正常结束，两处引用也能对上。'],
      ['适用条件', 0, '普通商城页面在大促期间要报 100% ，客服工作台仍报 10% 。'],
    ])

  const research = article('/posts/ai/research-agent-or-tools/')
  research('candidates', '历史实验', '调研台如何数候选',
    '调研台直接读取 `candidates.length`，所以显示 **4 个候选**。工具在 `src/components` 扫描了 7 个条目，排除一个目录、一份测试文件和一份 Storybook 示例。两边的模型都写成了 7 个。\n\n如果只修计数，Jay 会先让工具直接返回候选数、扫描范围和截断标记。',
    '这次清单没有截断。4 只代表这个目录筛出的候选，不能推断整个仓库只有 4 个组件。', [
      ['扫描范围', 1, '工具扫完 src/components ，返回了下面几个字段。'],
      ['工具返回', 1, '{ "scannedEntries" : 7 , "candidates" : [ "Button.tsx" , "Card.tsx" , "Modal.tsx" , "nested/Deep.tsx" ], "truncated" : false }'],
      ['排除项', 1, '七个条目里有一个目录、一份测试文件和一份 Storybook 示例。'],
      ['计数方法', 1, '两边的模型都写了七个。调研台显示四个，因为程序直接读了 candidates.length 。只为修这个错误，我会先让工具直接返回候选数，连同扫描范围和截断标记交给通用 Agent。'],
      ['适用范围', 1, '要数清整个仓库的组件，还得看这些文件导出了什么、其他目录有没有组件。'],
    ])
  research('agent', '一般建议', '什么时候保留调研台',
    '自己看几个文件时，Jay 会先用通用 Agent。需要别人接续、把结果交给下游或等待授权时，先确认工具能否保存证据、状态和权限。现成工具做得到，就沿用它。\n\n同一批样例里，两边输入摘要和模型输出相同。缺失第二页正文时，调研台保留了第一页证据，拒绝生成两页的比较结论。',
    '这次只比较三道题，中断、审批和取消只在自写一侧验证，无法据此给通用 Agent 排名。', [
      ['取舍', 3, '自己看一眼、点开两个文件，通用 Agent 就很好用。要让别人接着跑、把结果送进下一步流程，或者在读下一页前等人批准，我会先把证据、状态和权限的保存方式定下来。现有工具能做到，就沿用它。'],
      ['对照条件', 3, '模型都在本机运行，用 Qwen2.5-3B-Instruct-4bit，温度为 0。'],
      ['复核', 3, '最后一轮，三道题共九轮。我逐轮比对，两边发给模型的输入摘要相同，模型返回的文字也相同。'],
      ['失败样例', 2, '调研台保留了第一页的默认值、配置项和出处，列出第二页的失败原因。缺了第二页，报告就不生成两页的比较结论。'],
      ['限制', 3, '中断、审批和取消只在自写一侧做了验证'],
    ])

  const schema = ragNodes.find(n => n.id === 'schema')
  const code = readFileSync(new URL('../../pages/posts/ai/rag/db/schema.mjs.txt', import.meta.url), 'utf8')
  const pipeline = readFileSync(new URL('../../pages/posts/ai/rag/lib/ingest/pipeline.mjs.txt', import.meta.url), 'utf8')
  if (!schema?.anchor || !code.includes('dimensions = 1024') || !code.includes("vector('embedding', { dimensions })") ||
      !pipeline.includes('pgvector')) throw Error('Verify the published tutorial storage schema')
  article(ragPath)('tutorial', '教程示例', '教程如何保存向量',
    'RAG 教程使用 PostgreSQL 和 pgvector。每个片段的正文、元数据和向量放在同一行，向量写入 `chunks.embedding`，类型为 `vector(1024)`。',
    '教学项目版本 ' + revision + '。向量维度跟随模型，更换模型需要核对列和索引并重新编码文档。', [
      ['表定义', schema.anchor, schema.example],
      ['写入方式', schema.anchor, schema.technical],
      ['模型变更', schema.anchor, schema.tip.answer],
    ])
  return records
}
