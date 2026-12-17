import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

const five = '/posts/english/grammar-theater/five-patterns/'
const be = '/posts/english/grammar-theater/be-empty-verb/'
const slots = '/posts/english/grammar-theater/noun-phrase-slots/'
const position = '/posts/english/grammar-theater/modifier-position/'
const comparative = '/posts/english/grammar-theater/comparative-restore/'
const category = '/posts/english/grammar-theater/'
const guide = category + 'introduction/'
const tense = category + 'tense-reference/'

async function openLesson(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
}

async function reachDrill(page: Page) {
  await page.getByRole('button', { name: 'A. 两个动词的性质不同' }).click()
  for (const label of ['认识五种基本句型', '先看及物与不及物', '能带两个宾语的动词', '另一种尾巴：补语', '补语也能挂在宾语后面', '动手：句型工作台']) {
    await page.getByRole('button', { name: label }).click()
  }
}

test('static HTML keeps full text and the category lists the series', async ({ request }) => {
  for (const [path, texts] of [
    [five, ['五种基本句型：动词决定一切', 'The cat was a mouse.', 'id="heading-6"']],
    [be, ['be 和分词：这是一种状态，还是一次动作？', 'The door remained closed.', 'The door was closed at noon by the guard.']],
    [guide, ['三步读懂一个长句', '第四季 · 改写', 'Because the build failed, we postponed the release planned for noon.']],
    [tense, ['同一次失败，为什么用不同的时态？', '故障日志', '今日构建面板', 'By 16:00, the worker had restarted twice.']],
    [category, ['语法不用背', '五种基本句型：动词决定一切', 'be 和分词', '同一次失败，为什么用不同的时态？']],
  ] as const) {
    const response = await request.get(path)
    expect(response.ok()).toBe(true)
    const body = await response.text()
    for (const text of texts) expect(body).toContain(text)
  }
})

test('the five-patterns story branches and retains progress after a reload', async ({ page }) => {
  await openLesson(page, five)
  const verb = page.getByRole('button', { name: 'A. 两个动词的性质不同' })
  const length = page.getByRole('button', { name: 'B. 只是句子长短不同' })
  await expect(verb).toBeVisible()
  await expect(page.getByRole('heading', { name: /句子 = 主部 \+ 述部/ })).toHaveCount(0)
  await verb.click()
  await expect(page.getByText(/对。fail 可以独立完成动作/)).toBeVisible()
  await expect(page.getByText(/长短是表面现象/)).toBeHidden()
  await page.reload()
  await expect(page.getByText(/对。fail 可以独立完成动作/)).toBeVisible()
  await page.getByRole('button', { name: '认识五种基本句型' }).click()
  await expect(page.getByRole('region', { name: '第一幕 · 句子的骨架' })).toBeFocused()
  await page.getByRole('button', { name: '从头来过' }).click()
  await expect(verb).toBeVisible()
  await expect(page.getByRole('heading', { name: /句子 = 主部 \+ 述部/ })).toHaveCount(0)
  await length.click()
  await expect(page.getByText(/长短是表面现象/)).toBeVisible()
  await expect(page.getByText(/对。fail 可以独立完成动作/)).toBeHidden()
})

test('the pattern bench strips modifiers, judges patterns and survives mode switches', async ({ page }) => {
  await openLesson(page, five)
  await reachDrill(page)
  const bench = page.getByRole('region', { name: '句型工作台', exact: true })
  await bench.getByRole('button', { name: 'pitifully' }).click()
  await bench.getByRole('button', { name: '核对修饰语' }).click()
  await expect(bench.getByText(/剩下 2 个主要元素/)).toBeVisible()
  await bench.getByRole('button', { name: 'S + V', exact: true }).click()
  await expect(bench.getByText('正确：S + V。')).toBeVisible()
  await bench.getByRole('button', { name: '下一句' }).click()
  await bench.getByRole('button', { name: 'The cat', exact: true }).click()
  await bench.getByRole('button', { name: '核对修饰语' }).click()
  await expect(bench.getByText(/是主要元素，点掉它们句子就不成立/)).toBeVisible()
  await bench.getByRole('button', { name: 'The cat', exact: true }).click()
  await bench.getByRole('button', { name: '核对修饰语' }).click()
  await bench.getByRole('button', { name: 'S + V + C', exact: true }).click()
  await expect(bench.getByText(/The cat was a mouse\. 意思和原句完全不同/)).toBeVisible()
  await bench.getByRole('button', { name: 'S + V + O', exact: true }).click()
  await expect(bench.getByText('正确：S + V + O。')).toBeVisible()
  await page.getByRole('button', { name: '直接阅读' }).click()
  await expect(bench).toBeHidden()
  await expect(page.getByText('五句核对结果')).toBeVisible()
  await page.getByRole('button', { name: '交互阅读' }).click()
  await expect(bench.getByText('正确：S + V + O。')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('the participle lesson reveals context and keeps both readings in the full article', async ({ page }) => {
  await openLesson(page, be)
  await page.getByRole('button', { name: '描述状态：门当时是关着的' }).click()
  await expect(page.getByText('现场观察', { exact: true })).toBeVisible()
  await expect(page.getByText('操作日志', { exact: true })).toBeHidden()
  await page.getByRole('button', { name: '从头来过' }).click()
  await page.getByRole('button', { name: '记录动作：有人把门关上了' }).click()
  await expect(page.getByText('操作日志', { exact: true })).toBeVisible()
  await expect(page.getByText('现场观察', { exact: true })).toBeHidden()
  for (const label of ['把状态和动作放在一起比较', '再看两个带 -ing 的句子', '再试一个过去分词', '试着判断几条新句子']) {
    await page.getByRole('button', { name: label }).click()
  }
  const judge = page.getByRole('region', { name: '分词判题', exact: true })
  await expect(judge.getByText('The instructions are very confusing.')).toBeVisible()
  await judge.getByRole('button', { name: '进行结构' }).click()
  await expect(judge.getByText(/再想想——正确答案是另一个/)).toBeVisible()
  await expect(judge.getByText(/支持形容词的读法/)).toBeVisible()
  await judge.getByRole('button', { name: '下一句' }).click()
  await expect(judge.getByText('The report was updated at noon by the editor.')).toBeVisible()
  await page.getByRole('button', { name: '直接阅读' }).click()
  await expect(judge).toBeHidden()
  await expect(page.getByText('现场观察', { exact: true })).toBeVisible()
  await expect(page.getByText('操作日志', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: /状态、进行和被动怎样接到下一集/ })).toBeVisible()
  await expect(page.getByText('需要上下文', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '从头来过' }).click()
  await page.getByRole('button', { name: '信息不足：我想看上下文' }).click()
  await expect(page.getByText(/两种读法都可能/)).toBeVisible()
})

test('an unrevealed anchor opens the full article without advancing the story', async ({ page }) => {
  await page.goto(five + '#heading-4')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await expect(page.getByRole('button', { name: '直接阅读' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#heading-4')).toBeInViewport()
  await page.getByRole('button', { name: '交互阅读' }).click()
  await expect(page.getByRole('button', { name: 'A. 两个动词的性质不同' })).toBeVisible()
  await expect(page.locator('#heading-4')).toBeHidden()
  expect(new URL(page.url()).hash).toBe('')
})

test('the series map diagram renders its own nodes', async ({ page }, testInfo) => {
  await openLesson(page, '/posts/english/grammar-theater/introduction/')
  const diagram = page.locator('main .article-diagram')
  await expect(diagram.locator('svg')).toHaveCount(1)
  await expect(diagram.locator('svg')).toContainText('找句子骨架')
  await expect(diagram.locator('svg')).toContainText('还原检验')
  await diagram.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('series-map.png'), animations: 'disabled' })
})

test('new scenes share one entrance effect and respect reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openLesson(page, five)
  await page.getByRole('button', { name: 'B. 只是句子长短不同' }).click()
  const result = page.getByRole('region', { name: '开场 · 动词的性质' })
  await expect(result.locator(':scope > div').first()).toHaveCSS('animation-name', 'reveal-content')
  await expect(result).toBeFocused()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: '认识五种基本句型' }).click()
  const next = page.getByRole('region', { name: '第一幕 · 句子的骨架' })
  await expect(next.locator(':scope > div').first()).toHaveCSS('animation-name', 'none')
  await expect(next).toBeFocused()
  await expect(next).toBeInViewport()
})

test('the slot assembly enforces slot rules and the pronoun judge checks antecedents', async ({ page }) => {
  await openLesson(page, slots)
  await page.getByRole('button', { name: 'A. 第一句少了限定词' }).click()
  await page.getByRole('button', { name: '看名词短语的构造' }).click()
  const assembly = page.getByRole('region', { name: '名词短语装配' })
  await assembly.getByRole('button', { name: 'that', exact: true }).click()
  await assembly.getByRole('button', { name: 'flowers', exact: true }).click()
  await assembly.getByRole('button', { name: 'shop', exact: true }).click()
  await assembly.getByRole('button', { name: '装配核对' }).click()
  await expect(assembly.getByText(/装配有误/)).toBeVisible()
  await assembly.getByRole('button', { name: '再试一次' }).click()
  await assembly.getByRole('button', { name: 'flower', exact: true }).click()
  await assembly.getByRole('button', { name: '装配核对' }).click()
  await expect(assembly.getByText('装配正确：that flower shop。')).toBeVisible()
  await assembly.getByRole('button', { name: '下一个短语' }).click()
  await expect(assembly.getByText(/目标意思：一个五岁大的男孩/)).toBeVisible()
  for (const label of ['可数与不可数', '形容词的两种位置', '代词：省略的代价']) {
    await page.getByRole('button', { name: label }).click()
  }
  const judge = page.getByRole('region', { name: '代词判题' })
  await judge.getByRole('button', { name: '人称不一致' }).click()
  await expect(judge.getByText('判断正确。')).toBeVisible()
  await expect(judge.getByText(/people 是第三人称/)).toBeVisible()
})

test('the position lab shows ambiguity and the space judge reads perspective', async ({ page }) => {
  await openLesson(page, position)
  await page.getByRole('button', { name: 'C. 两种都讲得通，没写清楚' }).click()
  await expect(page.getByText(/修饰语有两条修辞原则/)).toBeVisible()
  await page.getByRole('button', { name: '把 quietly 摆三个位置' }).click()
  const lab = page.getByRole('region', { name: '副词位置实验' })
  await expect(lab.getByText(/模棱两可：quietly 可能修饰 filmed/)).toBeVisible()
  await lab.getByRole('button', { name: '放动词前' }).click()
  await expect(lab.getByText(/清楚且保住原意/)).toBeVisible()
  await lab.getByRole('button', { name: '放 playing 前' }).click()
  await expect(lab.getByText(/清楚但意思变了/)).toBeVisible()
  for (const label of ['频率副词', '最有弹性的修饰语', '空间介词的视角']) {
    await page.getByRole('button', { name: label }).click()
  }
  const judge = page.getByRole('region', { name: '空间介词判题' })
  await judge.getByRole('button', { name: 'at', exact: true }).click()
  await expect(judge.getByText('判断正确。')).toBeVisible()
  await expect(judge.getByText(/约碰面地点/)).toBeVisible()
})

test('the restore slider walks a comparison back to two symmetric sentences', async ({ page }) => {
  await openLesson(page, comparative)
  await page.getByRole('button', { name: 'A. 比较的对象不对称' }).click()
  await page.getByRole('button', { name: '比较句其实是复句' }).click()
  const slider = page.getByRole('region', { name: '比较句还原滑杆' })
  await expect(slider.getByText('Unit 3 is longer than Unit 4.')).toBeVisible()
  for (let count = 0; count < 3; count++) await slider.getByRole('button', { name: '下一步' }).click()
  await expect(slider.getByText('Unit 3 is long. / Unit 4 is not so long.')).toBeVisible()
  await expect(slider.getByRole('button', { name: '下一步' })).toBeDisabled()
  await slider.getByRole('button', { name: '上一步' }).click()
  await expect(slider.getByText('Unit 3 is longer [than Unit 4 is long].')).toBeVisible()
  await slider.getByRole('button', { name: 'as … as（等于）' }).click()
  await expect(slider.getByText('Unit 4 is as boring as Unit 3.')).toBeVisible()
  for (let count = 0; count < 3; count++) await slider.getByRole('button', { name: '下一步' }).click()
  await expect(slider.getByText('Unit 4 is boring. / Unit 3 is boring.')).toBeVisible()
})

test('the category page marks started and completed episodes from local progress', async ({ page }) => {
  await openLesson(page, category)
  await expect(page.locator('.lesson-progress')).toHaveCount(0)
  await page.getByRole('link', { name: /五种基本句型：动词决定一切/ }).click()
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.getByRole('button', { name: 'A. 两个动词的性质不同' }).click()
  await page.goto(category)
  await expect(page.locator('.lesson-progress[data-status="started"]')).toHaveCount(1)
  for (const label of ['认识五种基本句型', '先看及物与不及物', '能带两个宾语的动词', '另一种尾巴：补语', '补语也能挂在宾语后面', '动手：句型工作台', '收束']) {
    await page.goto(category)
    await page.getByRole('link', { name: /五种基本句型：动词决定一切/ }).click()
    await page.getByRole('button', { name: label }).click()
  }
  await page.goto(category)
  const done = page.locator('.lesson-progress[data-status="done"]')
  await expect(done).toHaveCount(1)
  await expect(done).toHaveText('已完成')
  await expect(page.locator('.lesson-progress[data-status="started"]')).toHaveCount(0)
})

test('season one static HTML keeps the full prose of every episode', async ({ request }) => {
  for (const [path, texts] of [
    [slots, ['名词短语的三个插槽', '撕一页纸的实验', '只能有一个先行词']],
    [position, ['修饰语的位置', '频率副词：普通动词前', '点线面体是说话者的主观认定']],
    [comparative, ['比较句法：还原两句，检验对称', '准关系代名词的误会', '保留 at']],
  ] as const) {
    const response = await request.get(path)
    expect(response.ok()).toBe(true)
    const body = await response.text()
    for (const text of texts) expect(body).toContain(text)
  }
})

test('the guide opens separate explanations and links to the new episode', async ({ page }) => {
  await openLesson(page, guide)
  await page.getByText('先找主句', { exact: true }).click()
  await expect(page.getByText(/把开头的原因收起来/)).toBeVisible()
  await expect(page.getByText(/交代推迟的原因/)).toBeHidden()
  await page.getByText('先找原因', { exact: true }).click()
  await expect(page.getByText(/交代推迟的原因/)).toBeVisible()
  await page.getByRole('link', { name: '时态与参照点', exact: true }).click()
  await expect(page).toHaveURL(tense)
})

test('the incident route reveals logs, retries and reaches the final exercise', async ({ page, isMobile }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openLesson(page, tense)
  await expect(page.getByRole('button', { name: '交互阅读' })).toHaveAttribute('aria-pressed', 'true')
  const evidence = page.getByRole('region', { name: '第一幕 · 打开你需要的证据' })
  await expect(evidence).toBeHidden()
  const opening = page.getByRole('button', { name: /写故障复盘/ })
  if (isMobile) await opening.tap()
  else {
    await opening.focus()
    await page.keyboard.press('Enter')
  }
  await expect(evidence).toBeFocused()
  await expect(evidence).toBeInViewport()
  await expect(evidence.locator(':scope > div').first()).toHaveCSS('animation-name', 'reveal-content')
  await expect(evidence.getByText('故障日志', { exact: true })).toBeVisible()
  await expect(evidence.getByText('今日构建面板', { exact: true })).toBeHidden()
  await evidence.screenshot({ path: testInfo.outputPath('tense-incident.png'), animations: 'disabled' })
  await evidence.getByRole('button', { name: 'The job has failed twice so far today.' }).click()
  await expect(evidence.getByRole('status')).toContainText('没说第一次失败是几点')
  const exchange = page.getByRole('region', { name: '第二幕 · 把句子换个场景' })
  await expect(exchange).toBeHidden()
  await evidence.getByRole('button', { name: 'The job failed at 09:00.' }).click()
  await expect(exchange.getByText(/复盘写好了/)).toBeVisible()
  await page.reload()
  await expect(exchange.getByText(/复盘写好了/)).toBeVisible()
  await exchange.getByRole('button', { name: '补上今天截至现在的累计次数' }).click()
  const reference = page.getByRole('region', { name: '第三幕 · 改变参照点' })
  await reference.getByRole('button', { name: /15:00 · 现在发问时/ }).click()
  await expect(reference.getByRole('status')).toContainText('下午 2 点又失败一次')
  await reference.getByRole('button', { name: /12:00 · 中午开会时/ }).click()
  await expect(page.getByText('By noon, the job had failed twice.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '看看明天的日程怎么写' }).click()
  await page.getByRole('button', { name: '用一条重启记录试试' }).click()
  const transfer = page.getByRole('region', { name: '终幕 · 用新记录独立判断' })
  await transfer.getByRole('button', { name: 'By 16:00, the worker had restarted twice.' }).click()
  await expect(page.getByRole('heading', { name: '交接记录的写法' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await openLesson(page, category)
  await expect(page.getByRole('link', { name: /同一次失败/ })).toContainText('已完成')
})

test('the status route reveals a different exercise and keeps its place after direct reading', async ({ page, isMobile }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, tense)
  await page.getByRole('button', { name: /发状态更新/ }).click()
  const evidence = page.getByRole('region', { name: '第一幕 · 打开你需要的证据' })
  await expect(evidence.locator(':scope > div').first()).toHaveCSS('animation-name', 'none')
  await expect(evidence.getByText('今日构建面板', { exact: true })).toBeVisible()
  await expect(evidence.getByText('故障日志', { exact: true })).toBeHidden()
  await evidence.screenshot({ path: testInfo.outputPath('tense-status.png'), animations: 'disabled' })
  await evidence.getByRole('button', { name: '查看推导' }).click()
  const exchange = page.getByRole('region', { name: '第二幕 · 把句子换个场景' })
  await expect(exchange.getByText(/状态更新发出去了/)).toBeVisible()
  await expect(exchange.getByText(/复盘写好了/)).toBeHidden()
  await page.getByRole('button', { name: '直接阅读' }).click()
  await expect(evidence.getByText('故障日志', { exact: true })).toBeVisible()
  await expect(exchange.getByText(/复盘写好了/)).toBeVisible()
  await expect(page.getByRole('heading', { name: '交接记录的写法' })).toBeVisible()
  await expect(exchange.getByRole('button', { name: '第一次失败具体在几点' })).toBeHidden()
  if (isMobile) await page.locator('.toc-compact > summary').click()
  const toc = page.getByRole('navigation', { name: '文章目录' })
  await toc.getByRole('link', { name: /换一条记录/ }).click()
  await expect(page.getByRole('heading', { name: /换一条记录/ })).toBeInViewport()
  await page.getByRole('button', { name: '交互阅读' }).click()
  await expect(exchange.getByText(/状态更新发出去了/)).toBeVisible()
  await expect(exchange.getByText(/复盘写好了/)).toBeHidden()
  await expect(page.getByRole('heading', { name: '交接记录的写法' })).toBeHidden()
  await exchange.getByRole('button', { name: '第一次失败具体在几点' }).click()
  await expect(page.getByRole('list', { name: '上午失败与中午会议的时间顺序' })).toBeVisible()
  await page.getByRole('button', { name: '查看推导' }).click()
  await expect(page.getByText('By noon, the job had failed twice.', { exact: true })).toBeVisible()
})
