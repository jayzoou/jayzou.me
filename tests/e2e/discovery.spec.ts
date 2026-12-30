import type { Page } from '@playwright/test'
import { test, expect, simulateKnowledgeUpdate } from './fixtures'
import { paths, ragPath } from '../../shared/ai/rag'

test.use({ mockApi: false })

async function ask(page: Page, text: string) {
  const button = page.getByRole('button', { name: '发送', exact: true })
  await page.locator('#chat-input').fill(text)
  await button.click()
  await expect(button).toBeVisible()
  await expect(page.locator('.chat-user-text').last()).toHaveText(text)
  return page.getByRole('article', { name: '助手回复' }).last()
}

test('两个按钮一起变，先读共享计数再亲手切换两种写法', async ({ page }) => {
  await page.goto('/ask/')
  const reply = await ask(page, '两个点赞按钮的数字会一起变')
  await expect(reply.locator('.source-card').first()).toContainText('共用 count')
  await expect(reply.getByRole('link').first()).toHaveAttribute('href', '/posts/js_core/#heading-3')
  await reply.getByRole('link', { name: /查看原文中的点赞示例/ }).click()
  await expect(page).toHaveURL('/posts/js_core/#heading-9')
  const lab = page.getByRole('region', { name: '两只猫，各点几次' })
  for (const [mode, count] of [['共用一个', 1], ['各自保存', 0]] as const) {
    await lab.getByRole('button', { name: mode }).click()
    await lab.getByRole('button', { name: '给阿橘点赞' }).click()
    await expect(lab).toContainText('阿橘 · 1 赞')
    await expect(lab).toContainText('芝麻 · ' + count + ' 赞')
  }
})

test('先问清谁涨了，短答定位到等待期间换对象，不推荐共享计数实验', async ({ page }) => {
  await page.goto('/ask/')
  const first = await ask(page, '我给一只猫点赞，为什么另一只猫也变了？')
  await expect(first).toContainText('两个都加一，还是只加到了另一只？')
  await expect(first.locator('.source-card')).toHaveCount(0)
  const reply = await ask(page, '只加到了另一只')
  await expect(reply).toContainText('点击时记住')
  await expect(reply.getByRole('link')).toHaveCount(1)
  await reply.getByRole('link').click()
  await expect(page).toHaveURL('/posts/js_core/#heading-23')
  const album = page.getByRole('region', { name: '相册里的赞' })
  const sesame = album.getByRole('button', { name: '打开芝麻的照片' })
  for (const [mode, count] of [['回复时再看', '9'], ['点击时记住', '8']]) {
    await album.getByRole('button', { name: mode }).click()
    await album.getByRole('button', { name: '给阿橘点赞' }).click()
    await sesame.click()
    await album.getByRole('button', { name: '让服务器回复' }).click()
    await expect(sesame).toContainText(count)
  }
})

test('文章目录能按现象定位并把原问题交给阿橘', async ({ page }) => {
  await page.goto('/posts/?view=list&q=' + encodeURIComponent('我给一只猫点赞，为什么另一只猫也变了？'))
  const choices = page.getByRole('region', { name: '选择点赞现象' })
  await expect(choices.getByRole('link', { name: /两个都加一/ })).toHaveAttribute('href', '/posts/js_core/#heading-3')
  await expect(choices.getByRole('link', { name: /只有另一只涨/ })).toHaveAttribute('href', '/posts/js_core/#heading-23')
  for (const [query, href] of [
    ['两个点赞按钮的数字会一起变', '/posts/js_core/#heading-3'],
    ['用户点了停止，为什么日志里还是工具超时？', '/posts/ai/agent-loop-guardrails-mcp/#agent-cancel'],
    ['想试试面试教练断线后怎么恢复', '/projects/#project-interview-coach'],
    ['哪儿能玩一下模拟面试时断流的例子', '/projects/#project-interview-coach'],
    ['想看面试断线后恢复的代码', '/posts/ai/llm-sse-to-ai-sdk/#sdk-load'],
    ['给阿橘点，只有芝麻涨', '/posts/js_core/#heading-23'],
  ]) {
    await page.goto('/posts/?view=list&q=' + encodeURIComponent(query))
    await expect(page.locator('main a[href="' + href + '"]')).toHaveCount(1)
  }
  await page.getByRole('link', { name: /问阿橘/ }).first().click()
  await expect(page.locator('#chat-input')).toHaveValue('给阿橘点，只有芝麻涨')
  await expect(page.locator('.chat-user-text')).toHaveCount(0)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.locator('.chat-user-text')).toHaveText('给阿橘点，只有芝麻涨')
  await expect(page.locator('.source-card a').first()).toHaveAttribute('href', '/posts/js_core/#heading-23')
})

test('面试教练的模拟断线直达能复验保存前后的区别', async ({ page }) => {
  await page.goto('/ask/')
  const reply = await ask(page, '哪儿能玩一下模拟面试时断流的例子')
  await expect(reply.getByRole('group', { name: '选择断线问题的目标' })).toHaveCount(0)
  await reply.getByRole('link', { name: /模拟断线/ }).click()
  await expect(page).toHaveURL('/projects/#project-interview-coach')
  const coach = page.getByRole('article', { name: '面试教练' })
  await coach.getByRole('button', { name: '模拟刷新' }).click()
  await expect(coach).toContainText('已找回回复')
  await coach.getByText('提交前停止', { exact: true }).click()
  await expect(coach).toContainText('未找到新回复')
})

test('日志显示超时，沿原文入口核对外层取消状态', async ({ page }) => {
  await page.goto('/ask/')
  const reply = await ask(page, '用户点了停止，为什么日志里还是工具超时？')
  await expect(reply.getByRole('link').first()).toHaveAttribute('href', '/posts/ai/agent-loop-guardrails-mcp/#agent-cancel')
  await reply.locator('.source-card').first().getByText('查看原文摘录').click()
  await expect(reply.locator('blockquote').first()).toContainText('clearTimeout')
  await page.getByRole('button', { name: /带我验证.*Agent/ }).click()
  const probe = page.getByRole('dialog', { name: /Agent/ })
  await expect(probe.getByRole('status')).toContainText('TOOL_TIMEOUT · 300 ms')
  await probe.getByRole('checkbox', { name: /100 ms/ }).check()
  await expect(probe.getByRole('status')).toContainText('cancelled · 100 ms')
})

test('模糊断线问题只问一次，改选后保留草稿、旧回答并能查到取回历史的代码', async ({ page }) => {
  const bodies: string[] = []
  page.on('request', req => { if (req.url().endsWith('/api/chat')) bodies.push(req.postData()!) })
  await page.goto('/ask/')
  const question = '模拟面试断线了'
  const reply = await ask(page, question)
  const options = reply.getByRole('group', { name: '选择断线问题的目标' })
  await expect(options.getByRole('button')).toHaveText(['模拟一次断线', '看恢复代码', '先解释原理'])
  const draft = page.locator('#chat-input')
  await draft.fill('再问一个问题，先别发')
  await options.getByRole('button', { name: '看恢复代码' }).click()
  await expect(reply.locator('.source-card a')).toHaveAttribute('href', '/posts/ai/llm-sse-to-ai-sdk/#sdk-load')
  await expect(reply).toContainText('loadSession')
  await expect(draft).toHaveValue('再问一个问题，先别发')
  expect(bodies).toHaveLength(2)
  expect(JSON.parse(bodies[1])).toMatchObject({ redirectGoal: { target: 'code' },
    messages: [{ parts: [{ text: question }] }] })
  expect(bodies[1]).not.toMatch(/先别发|previousSources|想自己试一次/)
  await page.reload()
  await expect(draft).toHaveValue('再问一个问题，先别发')
  await expect(page.locator('.chat-user-text')).toHaveText([question, question])
  await expect(page.getByRole('article', { name: '助手回复' }).first()).toContainText('你想自己试一次')
  await reply.locator('.source-card a').click()
  await expect(page.locator('#sdk-load')).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('button', { name: '刷新能找回没有回执的回答吗？' }).click()
  await expect(page.getByText(/提交前停止就没有那一轮/).first()).toBeVisible()
})

test('明确指定 SDK 时直达，仍能改选原理或模拟，资料更新后旧入口失效', async ({ page }) => {
  await page.goto('/ask/')
  const reply = await ask(page, '我只想看 SDK 教程里面试断流后恢复会话的代码')
  await expect(reply.locator('.source-card a')).toHaveAttribute('href', '/posts/ai/llm-sse-to-ai-sdk/#sdk-load')
  await reply.getByText('换个目标，保留原问题').click()
  await reply.getByRole('button', { name: '先解释原理' }).click()
  await expect(reply).toContainText('没收到回执，也可能已经保存')
  await reply.getByText('换个目标，保留原问题').click()
  await reply.getByRole('button', { name: '模拟一次断线' }).click()
  await expect(reply.getByRole('link', { name: /模拟断线/ })).toHaveAttribute('href', '/projects/#project-interview-coach')
  await simulateKnowledgeUpdate(page)
  await page.reload()
  await expect(reply).toContainText('暂时无法核对这组入口')
  await expect(page.getByText('换个目标，保留原问题')).toHaveCount(0)
})

test('只要文字不出入口，不相关的断线问题不推荐项目', async ({ page }) => {
  await page.goto('/ask/')
  const reply = await ask(page, '只要文字，面试断流后能找回回答吗')
  await expect(reply).toContainText('提交前')
  await expect(reply.getByRole('link')).toHaveCount(0)
  await expect(reply.locator('.recovery-options')).toHaveCount(0)
  await ask(page, '为什么我的蓝牙耳机总是断线？')
  await expect(reply).toContainText('目前没有找到匹配的站内内容')
  await expect(reply.locator('.source-card, .recovery-options')).toHaveCount(0)
})

test('两种大白话定义问法都打开总览，问两套向量模型才打开问题编码', async ({ page }) => {
  await page.goto('/ask/')
  for (const query of ['没学过，RAG 啥意思', '能用大白话说说 RAG 是啥吗']) {
    const reply = await ask(page, query)
    await reply.locator('.source-card a').first().click()
    await expect(page).toHaveURL(ragPath + '#heading-0')
    await expect(page.locator('h1#heading-0')).toContainText('检索增强生成')
    await page.goBack()
  }
  const reply = await ask(page, '文档跟提问可以各用一个向量模型吗')
  await reply.locator('.source-card a').first().click()
  await expect(page.locator('#rag-encode')).toHaveAttribute('aria-expanded', 'true')
  const panel = page.getByRole('region', { name: '节点讲解' })
  await panel.getByRole('button', { name: '问题和文档为什么要使用同一个 Embedding 模型？' }).click()
  await expect(panel).toContainText('同一套坐标')
})

for (const path of paths) {
  test('从阿橘逐个打开节点并返回 · ' + path.title, async ({ page }) => {
    await page.goto('/ask/')
    for (const node of path.nodes) {
      const query = node.id === 'encode' ? '为什么入库和检索要用同一个 embedding 模型？' : '打开 RAG 教程的' + node.label
      const reply = await ask(page, query)
      await reply.locator('.source-card a').first().click()
      await expect(page).toHaveURL(ragPath + '#rag-' + node.id)
      await expect(page.locator('[data-path-id="' + path.id + '"]')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('#rag-' + node.id)).toHaveAttribute('aria-expanded', 'true')
      const panel = page.getByRole('region', { name: '节点讲解' })
      await expect(panel).toContainText(node.plain)
      await panel.getByRole('button', { name: node.tip.question }).click()
      await expect(panel).toContainText(node.tip.answer)
      await page.getByRole('link', { name: /回到刚才的问题/ }).first().click()
      await expect(page.locator('.chat-user-text').last()).toHaveText(query)
    }
  })
}
