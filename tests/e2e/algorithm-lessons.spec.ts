import { expect, test } from './fixtures'

test.use({ reducedMotion: 'reduce' })

const category = '/posts/algorithm/'

test('algorithm analysis separates scanning, building an index and reusing it', async ({ page }) => {
  await page.goto(`${category}algorithm_analysis/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const initial = page.locator('[data-lesson-beat="initial"]').getByRole('region', { name: '订单商品查找' })
  await initial.getByRole('button', { name: '运行查找' }).click()
  await expect(initial.getByText('9 次', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '把商品表放大一倍' }).click()
  const growth = page.locator('[data-lesson-beat="challenge"]').getByRole('region', { name: '订单商品查找' })
  for (const [size, comparisons] of [['8 件商品', '17 次'], ['16 件商品', '33 次']]) {
    await growth.getByRole('button', { name: size }).click()
    await growth.getByRole('button', { name: '运行查找' }).click()
    await expect(growth.getByText(comparisons, { exact: true })).toBeVisible()
  }

  await page.getByRole('button', { name: '试试先把商品编号排进索引' }).click()
  await page.getByRole('button', { name: '把建索引的成本也算进去' }).click()
  const compare = page.locator('[data-lesson-beat="compare"]').getByRole('region', { name: '订单商品查找' })
  await compare.getByRole('button', { name: '8 件商品' }).click()
  const scanning = compare.getByRole('group', { name: '逐条找' })
  const lookup = compare.getByRole('group', { name: '先建表再查' })
  await compare.getByRole('button', { name: '只查第一件' }).click()
  await compare.getByRole('button', { name: '运行查找' }).click()
  await expect(scanning.getByText('1 次', { exact: true })).toBeVisible()
  await expect(lookup.getByText('8 次 / 1 次', { exact: true })).toBeVisible()

  await compare.getByRole('button', { name: '查十批订单' }).click()
  await compare.getByRole('button', { name: '运行查找' }).click()
  await expect(scanning.getByText('170 次', { exact: true })).toBeVisible()
  await expect(lookup.getByText('8 次 / 30 次', { exact: true })).toBeVisible()
  await expect(lookup.getByText('8 项', { exact: true })).toBeVisible()
  for (const result of [scanning, lookup]) {
    await expect(result.getByText('商品 1、商品 8、找不到商品', { exact: true })).toBeVisible()
  }
})

test('after pagination and retry, Set keeps the first state and Map updates it', async ({ page }) => {
  await page.goto(`${category}hash/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const initial = page.locator('[data-lesson-beat="initial"]').getByRole('region', { name: '分页订单列表' })
  await initial.getByRole('button', { name: '加载第 1 页' }).click()
  await initial.getByRole('button', { name: '加载第 2 页' }).click()
  await expect(initial.getByText('4 条', { exact: true })).toBeVisible()
  await expect(initial.getByRole('listitem').filter({ hasText: /^A02/ })).toHaveText(['A02 待发货', 'A02 已发货'])

  await page.getByRole('button', { name: '先试试跳过见过的编号' }).click()
  const challenge = page.locator('[data-lesson-beat="challenge"]').getByRole('region', { name: '分页订单列表' })
  for (const action of ['加载第 1 页', '加载第 2 页', '重试第 2 页']) {
    await challenge.getByRole('button', { name: action }).click()
  }
  await expect(challenge.getByText('3 条', { exact: true })).toBeVisible()
  await expect(challenge.getByText('待发货', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '同一个编号，也可以换成刚收到的记录' }).click()
  await page.getByRole('button', { name: '对照两种写法怎样处理 A02' }).click()
  const compare = page.locator('[data-lesson-beat="compare"]').getByRole('region', { name: '分页订单列表' })
  for (const action of ['加载第 1 页', '加载第 2 页', '重试第 2 页']) {
    await compare.getByRole('button', { name: action }).click()
  }
  const set = compare.getByRole('group', { name: 'Set 保留先到记录' })
  const map = compare.getByRole('group', { name: 'Map 更新同编号记录' })
  await expect(set.getByText('待发货', { exact: true })).toBeVisible()
  await expect(map.getByText('已发货', { exact: true })).toBeVisible()
  await expect(compare.getByText('3 条', { exact: true })).toHaveCount(2)
})

test('binary search guides both inclusive boundaries and handles empty ranges', async ({ page }) => {
  await page.goto(`${category}binary_search/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const guess = page.getByRole('region', { name: '猜数字' })
  await guess.getByRole('button', { name: '8', exact: true }).click()
  await expect(guess.getByRole('button', { name: '7', exact: true })).toBeDisabled()
  for (const value of ['12', '10', '11']) await guess.getByRole('button', { name: value, exact: true }).click()
  await expect(guess.getByRole('status')).toContainText('已猜 4 次。猜对了')
  await page.getByRole('button', { name: '逐条筛选 100–200 元' }).click()
  await expect(page.getByRole('region', { name: '逐条筛选价格' }).getByRole('status')).toContainText('检查 9 件，找到 5 件')
  await page.getByRole('button', { name: '看看排好序的列表能省掉什么' }).click()
  await page.getByRole('button', { name: '用同样的办法找到另一条边界' }).click()
  await page.getByRole('button', { name: '自己走一遍两个边界' }).click()

  const lab = page.getByRole('region', { name: '逐步寻找价格边界' })
  const left = lab.getByRole('button', { name: '记中点，查左边' })
  const right = lab.getByRole('button', { name: '排除中点，查右边' })
  await right.click()
  await expect(lab.getByRole('status')).toContainText('150 元符合')
  await expect(lab.getByRole('status')).toContainText('中点是第 5 件')
  for (const choice of [left, right, left]) await choice.click()
  await expect(lab.getByRole('status')).toContainText('左边界已找到。起点是第 3 件')
  for (const choice of [right, right, left]) await choice.click()
  await expect(lab.getByText('区间内 5 件。')).toBeVisible()
  await expect(lab.getByText('检查 6 次中点')).toBeVisible()

  await lab.getByRole('button', { name: '恰好 200 元' }).click()
  for (const choice of [right, left, left, right, right, left]) await choice.click()
  await expect(lab.getByText('区间内 2 件。')).toBeVisible()

  await lab.getByRole('button', { name: '101–140 元' }).click()
  for (const choice of [left, right, right, right, left, right, right, right]) await choice.click()
  await expect(lab.getByText('区间内 0 件。')).toBeVisible()

  await lab.getByRole('button', { name: '270–300 元' }).click()
  for (let action = 0; action < 8; action++) await right.click()
  await expect(lab.getByRole('status')).toContainText('起点是列表末尾之后')
  await expect(lab.getByText('区间内 0 件。')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('two pointers dedup in place and compare costs on the same list', async ({ page }) => {
  await page.goto(`${category}array/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const initial = page.locator('[data-lesson-beat="initial"]').getByRole('region', { name: '有序列表去重' })
  await initial.getByRole('button', { name: '跑一遍去重' }).click()
  await expect(initial.getByText('13 次', { exact: true })).toBeVisible()
  await expect(initial.getByText('未改动', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '列表和导出共享同一份数据' }).click()
  const challenge = page.locator('[data-lesson-beat="challenge"]').getByRole('region', { name: '有序列表去重' })
  await challenge.getByRole('button', { name: '跑一遍去重' }).click()
  await expect(challenge.getByText('7 项，仍有重复', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '第二个 1 还有用吗？' }).click()
  await expect(page.locator('[data-lesson-beat="idea"] pre code')).toBeVisible()
  const walk = page.getByRole('region', { name: '逐个去重' })
  await walk.getByRole('button', { name: '写到第 2 格' }).click()
  await expect(walk.getByRole('status')).toContainText('再看看')
  await walk.getByRole('button', { name: '跳过' }).click()
  await walk.getByRole('button', { name: '写到第 2 格' }).click()
  await expect(walk.getByRole('status')).toHaveText('已留下 1、2')
  await page.getByRole('button', { name: '用同一份数据对照' }).click()
  const compare = page.locator('[data-lesson-beat="compare"]').getByRole('region', { name: '有序列表去重' })
  const before = compare.getByRole('group', { name: '改写前' })
  const after = compare.getByRole('group', { name: '改写后' })
  await compare.getByRole('button', { name: '跑一遍去重' }).click()
  await expect(before.getByText('13 次', { exact: true })).toBeVisible()
  await expect(before.getByText('7 项，仍有重复', { exact: true })).toBeVisible()
  await expect(after.getByText('6 次', { exact: true })).toBeVisible()
  await expect(after.getByText('0 个', { exact: true })).toBeVisible()
  await expect(after.getByText('1、2、3、4（原地生效）', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '如果从两头开始呢？' }).click()
  const practice = page.locator('[data-lesson-beat="practice"]')
  const answers = practice.locator('.lesson-choices').getByRole('button')
  await answers.first().click()
  await expect(practice.getByRole('status')).not.toBeEmpty()
  await answers.last().click()
  await expect(page.locator('[data-lesson-beat="complete"]')).toBeFocused()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('undo redo keeps discarded ops in a second stack', async ({ page }) => {
  await page.goto(`${category}stack_base/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const initial = page.locator('[data-lesson-beat="initial"]').getByRole('region', { name: '撤销重做栈' })
  for (const action of ['画圆', '画方', '撤销一步']) await initial.getByRole('button', { name: action }).click()
  await expect(initial.getByText('圆', { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: '试试把方块画回来' }).click()
  const challenge = page.locator('[data-lesson-beat="challenge"]').getByRole('region', { name: '撤销重做栈' })
  for (const action of ['画圆', '画方', '撤销一步', '重做一步']) await challenge.getByRole('button', { name: action }).click()
  await expect(challenge.getByText('撤销时已丢弃', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '挪到另一个栈里存着' }).click()
  await expect(page.locator('[data-lesson-beat="idea"] pre code')).toBeVisible()
  await page.getByRole('button', { name: '用同一组操作对照' }).click()
  const compare = page.locator('[data-lesson-beat="compare"]').getByRole('region', { name: '撤销重做栈' })
  const before = compare.getByRole('group', { name: '改写前' })
  const after = compare.getByRole('group', { name: '改写后' })
  for (const action of ['画圆', '画方', '撤销一步', '重做一步']) await before.getByRole('button', { name: action }).click()
  for (const action of ['画圆', '画方', '撤销一步', '重做一步']) await after.getByRole('button', { name: action }).click()
  await expect(before.locator('dd').first()).toHaveText('圆')
  await expect(after.locator('dd').first()).toHaveText('圆、方')

  await page.getByRole('button', { name: '换成排队领任务' }).click()
  const practice = page.locator('[data-lesson-beat="practice"]')
  const answers = practice.locator('.lesson-choices').getByRole('button')
  await answers.first().click()
  await expect(practice.getByRole('status')).not.toBeEmpty()
  await answers.last().click()
  await expect(page.locator('[data-lesson-beat="complete"]')).toBeFocused()
})

test('LRU keeps the recently used item and evicts the coldest', async ({ page }) => {
  await page.goto(`${category}chain/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const sequence = ['存 A', '存 B', '存 C', '读 A', '存 D']
  const initial = page.locator('[data-lesson-beat="initial"]').getByRole('region', { name: 'LRU 缓存' })
  for (const action of sequence) await initial.getByRole('button', { name: action, exact: true }).click()
  await expect(initial.getByText('B、C、D', { exact: true })).toBeVisible()
  await expect(initial.getByText('A', { exact: true })).toBeVisible()
  await expect(initial.getByText('命中', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'A 刚被读过，也被逐出？' }).click()
  const challenge = page.locator('[data-lesson-beat="challenge"]').getByRole('region', { name: 'LRU 缓存' })
  for (const action of [...sequence, '再读 A']) await challenge.getByRole('button', { name: action, exact: true }).click()
  await expect(challenge.getByText('未命中', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '让缓存记住使用顺序' }).click()
  const links = page.getByRole('region', { name: '移动节点' })
  await links.getByRole('button', { name: '摘下 B' }).click()
  await expect(links.getByRole('status')).toHaveText('旧端 ↔ A ↔ C ↔ 新端')
  await links.getByRole('button', { name: '接到末尾 B' }).click()
  await expect(links.getByRole('status')).toHaveText('旧端 ↔ A ↔ C ↔ B ↔ 新端')
  await expect(page.locator('[data-lesson-beat="idea"] pre code').filter({ hasText: 'function detach' })).toBeVisible()
  await expect(page.locator('[data-lesson-beat="idea"] pre code').filter({ hasText: 'function makeCache' })).toBeVisible()
  await page.getByRole('button', { name: '用同一组操作对照' }).click()
  const compare = page.locator('[data-lesson-beat="compare"]').getByRole('region', { name: 'LRU 缓存' })
  const before = compare.getByRole('group', { name: '改写前' })
  const after = compare.getByRole('group', { name: '改写后' })
  for (const action of [...sequence, '再读 A']) await before.getByRole('button', { name: action, exact: true }).click()
  for (const action of [...sequence, '再读 A']) await after.getByRole('button', { name: action, exact: true }).click()
  await expect(before.getByText('未命中', { exact: true })).toBeVisible()
  await expect(after.getByText('C、D、A', { exact: true })).toBeVisible()
  await expect(after.getByText('B', { exact: true })).toBeVisible()
  await expect(after.locator('dl').getByText('再读 A', { exact: true }).locator('..').getByRole('definition')).toHaveText('命中')

  await page.getByRole('button', { name: '命中时该做什么' }).click()
  const practice = page.locator('[data-lesson-beat="practice"]')
  const answers = practice.locator('.lesson-choices').getByRole('button')
  await answers.first().click()
  await expect(practice.getByRole('status')).not.toBeEmpty()
  await answers.last().click()
  await expect(page.locator('[data-lesson-beat="complete"]')).toBeFocused()
})

test('tree walk contrasts depth-first stack with breadth-first queue', async ({ page }) => {
  await page.goto(`${category}tree/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const dfsOrder = 'page → header → logo → nav → main → article'
  const bfsOrder = 'page → header → main → logo → nav → article'
  const initial = page.locator('[data-lesson-beat="initial"]').getByRole('region', { name: 'DOM 遍历' })
  for (let i = 0; i < 6; i++) await initial.getByRole('button', { name: '走一步' }).click()
  await expect(initial.getByText(dfsOrder, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '换成按层处理' }).click()
  const challenge = page.locator('[data-lesson-beat="challenge"]').getByRole('region', { name: 'DOM 遍历' })
  for (let i = 0; i < 6; i++) await challenge.getByRole('button', { name: '走一步' }).click()
  await expect(challenge.getByText(bfsOrder, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '两种走法，两种结构' }).click()
  await expect(page.locator('[data-lesson-beat="idea"] pre code')).toBeVisible()
  await page.getByRole('button', { name: '同一棵树，两种顺序' }).click()
  const compare = page.locator('[data-lesson-beat="compare"]').getByRole('region', { name: 'DOM 遍历' })
  const dfs = compare.getByRole('group', { name: '深度优先' })
  const bfs = compare.getByRole('group', { name: '广度优先' })
  for (let i = 0; i < 6; i++) await dfs.getByRole('button', { name: '走一步' }).click()
  for (let i = 0; i < 6; i++) await bfs.getByRole('button', { name: '走一步' }).click()
  await expect(dfs.getByText(dfsOrder, { exact: true })).toBeVisible()
  await expect(bfs.getByText(bfsOrder, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '找离根最近的节点' }).click()
  const practice = page.locator('[data-lesson-beat="practice"]')
  const answers = practice.locator('.lesson-choices').getByRole('button')
  await answers.first().click()
  await expect(practice.getByRole('status')).not.toBeEmpty()
  await answers.last().click()
  await expect(page.locator('[data-lesson-beat="complete"]')).toBeFocused()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('the three samples appear in the category and old anchors open direct reading', async ({ page }) => {
  await page.goto(category)
  await expect(page.getByRole('list', { name: '已发布文章' }).getByRole('link')).toHaveCount(16)
  await expect(page.getByText('四 · 从递归到树')).toBeVisible()
  for (const name of ['算法分析基础', 'Map 与 Set', '二分查找']) {
    await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible()
  }
  for (const [slug, anchor] of [['algorithm_analysis', 'heading-20'], ['hash', 'heading-23'], ['binary_search', 'heading-4']]) {
    await page.goto(`${category}${slug}/#${anchor}`)
    await expect(page.getByRole('button', { name: '直接阅读' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator(`#${anchor}`)).toBeInViewport()
    await expect(page.locator('[data-lesson-beat="idea"] pre code')).toBeVisible()
    await expect(page.locator('[data-lesson-beat="compare"] details')).toHaveAttribute('open', '')
  }
})
