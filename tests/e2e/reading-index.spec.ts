import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

test('home and archive serve reading links without loading the assistant or article bodies', async ({ page, request }) => {
  const manifest: Record<string, { file: string }> = JSON.parse(readFileSync('dist/.vite/pages.json', 'utf8'))
  const resources = new Set<string>()
  page.on('request', req => resources.add(new URL(req.url()).pathname))
  const home = await (await request.get('/')).text()
  expect(home).toContain('精选文章')
  expect(home).toContain('想找文章，或是多了解我一点？')
  expect(home).toContain('href="/ask/"')
  expect(home).not.toContain('id="chat-input"')
  const archive = await (await request.get('/posts/')).text()
  expect(archive).toContain('全部文章 · Jay Zou</title>')
  expect(archive).toContain('href="https://jayzou.me/posts/"')
  expect(archive).toContain('把英语长句拆开读，再合起来写')
  expect(archive).not.toContain('待发布')
  await page.goto('/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const series = page.getByRole('list', { name: '系列阅读' })
  await expect(series.locator('p')).toHaveText([
    '小模型拿了满分，我又换了套考题。',
    '在流程图上追踪一条消息。',
    '分治 · 贪心 · 回溯 · 动态规划',
  ])
  const featured = page.getByRole('list', { name: '精选文章' })
  await expect(featured.getByRole('heading')).toHaveText([
    '一次点击后的三个时刻', '我试着晚一点告诉 Codex 我的猜测', '20 个文件，怎么同时只上传 3 个？',
  ])
  await page.getByRole('link', { name: /^全部 \d+ 篇/ }).click()
  const rows = page.locator('main .article-row')
  await expect(rows).toHaveCount(35)
  await expect(rows.filter({ hasText: '浏览器缓存省掉了哪一步？' })).toHaveAttribute('href', '/posts/frontend/cache/')
  expect(await rows.evaluateAll(links => new Set(links.map(a => a.getAttribute('href'))).size)).toEqual(35)
  expect([...resources].filter(url => url.startsWith('/api/')).sort()).toEqual(['/api/activity', '/api/desk-weather'])
  const loaded = Object.keys(manifest).filter(file => file.endsWith('.mdx') && resources.has('/' + manifest[file].file))
  expect(loaded.sort()).toEqual(['pages/Index.mdx', 'pages/posts/Index.mdx'])
  await page.getByRole('button', { name: '返回筛选' }).click()
  await expect(page.getByRole('button', { name: /^全部/ })).toBeFocused()
  await expect(page.getByRole('heading', { name: '全部文章' })).toBeInViewport()
})

test('current and previous series titles find the same chapters in order', async ({ page }) => {
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const search = page.getByRole('searchbox')
  for (const [previous, current] of [
    ['AI 是怎么工作的？', 'AI 答对了，靠的是什么？'],
    ['从零开始开发 AI 应用', '从流式对话到 AI Agent'],
    ['算法是怎么想出来的？', '六场演出里的四种算法思路'],
  ]) {
    for (const query of [current, previous]) {
      await search.fill(query)
      await expect(page.locator('main .article-row .row-series')).toHaveText(
        [1, 2, 3, 4].map(position => current + ' · ' + position + '/4'),
      )
    }
  }
})

test('original article titles still find each renamed tutorial', async ({ page }) => {
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const search = page.getByRole('searchbox')
  for (const [original, title, path] of [
    ['两层注意力，怎样从一句话里找出「鱼」？', '「鱼」在两层注意力里绕了个弯', '/posts/ai/how-attention-works/'],
    ['我先说了自己的看法，Codex 的判断会变吗？', '我试着晚一点告诉 Codex 我的猜测', '/posts/ai/codex-independent-judgment/'],
    ['从手写 SSE 到 Vercel AI SDK，面试教练改了什么？', '给面试教练接入 Vercel AI SDK', '/posts/ai/llm-sse-to-ai-sdk/'],
    ['简明JavaScript', '简明 JavaScript', '/posts/js_core/'],
    ['一张乱序的节目单，怎么越拆越好排？', '一张节目单的分与合', '/posts/algorithm/divide-and-conquer/'],
    ['动态规划，到底该记住什么？', '一张从后往前填的动态规划表', '/posts/algorithm/dynamic-programming/'],
    ['双指针怎样给有序数组去重？', '用双指针给有序数组原地去重', '/posts/algorithm/array/'],
    ['滑动窗口，为什么不用从头再算？', '滑动窗口里的加减法', '/posts/algorithm/sliding_window/'],
    ['撤销和重做是怎么实现的？', '撤销和重做背后的两个栈', '/posts/algorithm/stack_base/'],
    ['窗口里的最大值怎么找？', '用单调队列找滑动窗口的最大值', '/posts/algorithm/monotonic_queue/'],
    ['递归，自己调用自己怎么就算出来了？', '顺着组织架构图看递归', '/posts/algorithm/recursion/'],
    ['遍历一棵树，先看同层还是先看子节点？', '同一棵树，两种遍历顺序', '/posts/algorithm/tree/'],
    ['浏览器渲染网页时做了什么？', '从 HTML 到像素，浏览器的渲染流程', '/posts/frontend/rendering/'],
    ['一次点击是怎样变成画面的', '一次点击后的三个时刻', '/posts/frontend/click-to-screen/'],
    ['浏览器缓存，究竟省掉了哪一步？', '浏览器缓存省掉了哪一步？', '/posts/frontend/cache/'],
    ['英语长句怎么拆，又怎么写？', '把英语长句拆开读，再合起来写', '/posts/english/grammar/'],
    ['AI 为什么这么聪明？', '语言模型靠预测下文，怎么还能推理？', '/posts/ai/why-ai-is-smart/'],
    ['没有人教它规则，它是怎么学会的？', '猫门认的是阿橘，还是坐垫？', '/posts/ai/how-ai-learns/'],
    ['一句话进入 AI 之后，发生了什么？', '「鱼」在两层注意力里绕了个弯', '/posts/ai/how-attention-works/'],
    ['AI 是怎么学会写代码，甚至自己干活的？', 'AI 写完代码，谁来运行和改错？', '/posts/ai/how-ai-follows-instructions/'],
    ['我先说了自己的看法，AI 还会独立判断吗？', '我试着晚一点告诉 Codex 我的猜测', '/posts/ai/codex-independent-judgment/'],
    ['从徒手 SSE 到 Vercel AI SDK：LLM 工程化之路', '给面试教练接入 Vercel AI SDK', '/posts/ai/llm-sse-to-ai-sdk/'],
    ['Map 与 Set 为什么这么好用？', 'Map 与 Set，重复订单该留哪一条？', '/posts/algorithm/hash/'],
    ['数组去重为什么要用两个下标？', '用双指针给有序数组原地去重', '/posts/algorithm/array/'],
    ['有了数组，为什么还需要链表？', '用 Map 和双向链表实现 LRU 缓存', '/posts/algorithm/chain/'],
    ['一棵树，应该从哪里开始遍历？', '同一棵树，两种遍历顺序', '/posts/algorithm/tree/'],
    ['堆与堆排序 · 找前三名为什么用小顶堆？', '找前三名，为什么用小顶堆？', '/posts/algorithm/heap/'],
    ['英语语法的逻辑', '把英语长句拆开读，再合起来写', '/posts/english/grammar/'],
    ['Vue 的底层逻辑', 'Vue 是怎么更新页面的？', '/posts/vue/'],
    ['浏览器的底层逻辑', '从 HTML 到像素，浏览器的渲染流程', '/posts/frontend/rendering/'],
    ['设计模式的底层逻辑', '八种设计模式的选择与组合', '/posts/design_patterns/'],
  ]) {
    await search.fill(original)
    await expect(page.getByRole('link', { name: new RegExp('^' + title) })).toHaveAttribute('href', path)
  }
})

test('featured stories return to the original row and preserve the assistant draft', async ({ page }) => {
  await page.goto('/')
  const row = page.getByRole('list', { name: '精选文章' }).getByRole('link', { name: /^一次点击后的三个时刻/ })
  await row.click()
  const back = page.getByRole('link', { name: '← 返回精选' }).first()
  await expect(back).toHaveAttribute('href', '/')
  await page.reload()
  await expect(back).toBeVisible()
  await back.click()
  await expect(row).toBeFocused()
  await page.getByRole('link', { name: /找不到想读的内容？.*问阿橘/ }).click()
  const draft = page.locator('#chat-input')
  await draft.fill('看看缓存策略')
  await page.getByRole('link', { name: 'Jay Zou 首页' }).click()
  await expect(draft).toHaveCount(0)
  await page.getByRole('link', { name: '问阿橘', exact: true }).click()
  await expect(draft).toHaveValue('看看缓存策略')
})

test('the category underline fades on phones and slides in both directions on desktop', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const filters = page.getByRole('group', { name: '按分类筛选' })
  const underline = filters.locator('.category-indicator')
  await expect(underline).toBeVisible()
  await expect(underline).toHaveCSS('width', '20px')
  await expect(underline).toHaveCSS('height', '2px')
  const switches = [[/^AI 应用开发/, false], [/^全部/, false], [/^英语语法/, isMobile], [/^全部/, isMobile]] as const
  for (const [name, changesRow] of switches) {
    const start = await underline.evaluate(line => {
      const box = line.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    })
    const button = filters.getByRole('button', { name })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    const [first, middle, last] = await underline.evaluate(line => {
      const [animation] = line.getAnimations()
      const duration = Number(animation.effect?.getComputedTiming().duration)
      animation.pause()
      return [0, .5, 1].map(progress => {
        animation.currentTime = progress * duration
        const box = line.getBoundingClientRect()
        return [box.x + box.width / 2, box.y + box.height / 2, Number(getComputedStyle(line).opacity)]
      })
    })
    if (changesRow) expect(last[1]).not.toBeCloseTo(start[1], 0)
    else expect(last[1]).toBeCloseTo(start[1], 0)
    if (isMobile) {
      expect(first.slice(0, 2)).toEqual(last.slice(0, 2))
      expect(middle.slice(0, 2)).toEqual(last.slice(0, 2))
      expect(first[2]).toBe(0)
      expect(middle[2]).toBeGreaterThan(0)
      expect(middle[2]).toBeLessThan(1)
      expect(last[2]).toBe(1)
    } else {
      expect(first[0]).toBeCloseTo(start[0], 0)
      expect(first[1]).toBeCloseTo(start[1], 0)
      expect(middle[0]).toBeGreaterThan(Math.min(first[0], last[0]))
      expect(middle[0]).toBeLessThan(Math.max(first[0], last[0]))
    }
    const target = await button.boundingBox()
    if (!target) throw new Error('Missing category button')
    expect(last[0]).toBeCloseTo(target.x + target.width / 2, 0)
    expect(last[1]).toBeGreaterThan(target.y + target.height / 2)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await filters.getByRole('button', { name: /^算法/ }).click()
  await expect(filters.getByRole('button', { name: /^算法/ }).locator('.category-indicator')).toBeVisible()
  expect(await underline.evaluate(line => line.getAnimations().length)).toBe(0)
})

test('article filters survive refresh, single-page tutorials and empty results', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const filters = page.getByRole('group', { name: '按分类筛选' })
  const search = page.getByRole('searchbox')
  const js = filters.getByRole('button', { name: /^JavaScript/ })
  await js.click()
  const article = page.getByRole('link', { name: /^简明 JavaScript/ })
  const intro = page.getByText('把函数交给按钮或定时器', { exact: false })
  await expect(intro).toBeVisible()
  await search.fill('JS 核心')
  await expect(intro).toHaveCount(0)
  await expect(article).toBeVisible()
  await search.fill('JavaScript 的底层逻辑')
  await expect(article).toBeVisible()
  await search.fill('Promise 事件循环')
  await expect(article).toBeVisible()
  await search.fill('闭包')
  await expect(article).toBeVisible()
  await page.reload()
  await expect(search).toHaveValue('闭包')
  await expect(js).toHaveAttribute('aria-pressed', 'true')
  const url = page.url()
  await article.click()
  await page.getByRole('link', { name: /返回全部文章/ }).first().click()
  await expect(page).toHaveURL(url)
  await expect(article).toBeFocused()
  await filters.getByRole('button', { name: /^算法/ }).click()
  await expect(article).toHaveCount(0)
  await page.getByRole('button', { name: '查看全部分类' }).click()
  await expect(search).toHaveValue('闭包')
  await expect(article).toBeVisible()
  await search.fill('肯定匹配不到的词')
  await page.getByRole('button', { name: '清除关键词' }).click()
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('')
  await filters.getByRole('button', { name: /^算法/ }).click()
  await expect(page.locator('main .article-row')).toHaveCount(18)
  await expect(page.getByRole('link', { name: '算法实验室' })).toHaveAttribute('href', '/posts/algorithm')
  await search.fill('订单 发货')
  await expect(page.getByRole('link', { name: /^Map 与 Set/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('series and individual articles share a category without sharing pagination', async ({ page, request }) => {
  const html = await (await request.get('/posts/ai-basics/')).text()
  expect(html).toContain('AI 通识 · Jay Zou</title>')
  const description = '训练用的例子、对话的上文，甚至你提问时的一句猜测，都可能影响模型的回答。'
  expect(html).toContain('name="description" content="' + description + '"')
  expect(html).toContain('href="https://jayzou.me/posts/ai-basics/"')
  expect(html).toContain('href="/posts/ai/why-ai-is-smart/"')
  expect(html).not.toContain('href="/posts/ai/llm-sse-streaming-chat/"')
  await page.goto('/posts/')
  await page.getByRole('button', { name: 'AI 通识 5' }).click()
  const group = page.getByRole('region', { name: 'AI 通识', exact: true })
  await expect(group.getByText(description, { exact: true })).toBeVisible()
  const chapters = group.getByRole('list', { name: 'AI 答对了，靠的是什么？' })
  await expect(chapters.getByRole('heading')).toHaveText([
    '语言模型靠预测下文，怎么还能推理？', '猫门认的是阿橘，还是坐垫？',
    '「鱼」在两层注意力里绕了个弯', 'AI 写完代码，谁来运行和改错？',
  ])
  await expect(group.getByRole('list', { name: '独立文章' }).getByRole('link')).toHaveCount(1)
  await group.getByRole('link', { name: '进入分类 AI 通识' }).click()
  await expect(page.getByRole('navigation', { name: '文章分类' }).getByRole('link', { name: 'AI 通识' }))
    .toHaveAttribute('aria-current', 'page')
  const single = page.getByRole('link', { name: /^我试着晚一点告诉 Codex/ })
  await single.click()
  await expect(page).toHaveURL('/posts/ai/codex-independent-judgment/')
  await expect(page.getByRole('navigation', { name: /AI 答对了，靠的是什么/ })).toHaveCount(0)
  const footer = page.getByRole('navigation', { name: '继续阅读' })
  await expect(footer.getByRole('link')).toHaveCount(1)
  await footer.getByRole('link', { name: '返回AI 通识目录' }).click()
  await expect(single).toBeFocused()
  await page.getByRole('searchbox').fill('AI 答对了，靠的是什么')
  await expect(page.locator('main .article-row')).toHaveCount(4)
  await page.getByRole('searchbox').fill('QKV')
  const third = page.getByRole('link', { name: /^「鱼」在两层注意力里/ })
  await expect(third).toContainText('AI 答对了，靠的是什么？ · 3/4')
  await third.click()
  await footer.getByRole('link', { name: /下一篇/ }).click()
  await expect(footer.getByRole('link', { name: /下一篇/ })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: /独立文章/ })).toHaveAttribute('href', '/posts/ai/codex-independent-judgment/')
  await footer.getByRole('link', { name: '返回AI 通识目录' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('QKV')
  await expect(third).toBeFocused()
})

test('home starts each series at chapter one and chapter navigation retains the original entry', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const starts = page.getByRole('list', { name: '系列阅读' })
  await expect(starts.getByRole('link')).toHaveCount(3)
  await expect(starts.getByRole('link', { name: /^六场演出里的四种算法思路/ })).toHaveAttribute('href', '/posts/algorithm/divide-and-conquer/')
  await expect(starts.getByRole('link', { name: /^AI 答对了，靠的是什么/ })).toHaveAttribute('href', '/posts/ai/why-ai-is-smart/')
  const development = starts.getByRole('link', { name: /从流式对话到 AI Agent/ })
  await development.click()
  await expect(page).toHaveURL('/posts/ai/llm-sse-streaming-chat/')
  const chapters = page.getByRole('navigation', { name: /从流式对话到 AI Agent/ })
  await expect(chapters.locator('[aria-current=page]')).toHaveText('1 SSE')
  await expect(page.getByRole('navigation', { name: '继续阅读' }).getByRole('link', { name: /上一篇/ })).toHaveCount(0)
  await chapters.getByRole('link', { name: /第 4 篇/ }).click()
  await expect(page).toHaveURL('/posts/ai/agent-loop-guardrails-mcp/')
  await expect(chapters.locator('[aria-current=page]')).toHaveText('4 Agent')
  await page.reload()
  await page.getByRole('link', { name: '← 返回首页' }).first().click()
  await expect(development).toBeFocused()
  await development.click()
  await chapters.getByRole('link', { name: /第 3 篇/ }).click()
  await expect(chapters.locator('[aria-current=page]')).toHaveText('3 RAG')
  await page.getByRole('link', { name: /从流式对话到 AI Agent 3\/4/ }).click()
  await expect(page).toHaveURL('/posts/ai/#series-ai-development')
  await expect(page.locator('main .article-row')).toHaveCount(4)
  await expect(page.getByRole('heading', { name: '独立文章' })).toHaveCount(0)
})
