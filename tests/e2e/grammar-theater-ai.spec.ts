import type { Page } from '@playwright/test'
import { grammarHelpPath } from '../../shared/ai/contracts'
import { test, expect } from './fixtures'

test.use({ mockApi: false })

const grammarPath = '/posts/english/grammar-theater/'
const hintRoute = '**' + grammarHelpPath

async function openEpisode(page: Page, slug: string, reducedMotion: 'reduce' | 'no-preference' = 'reduce') {
  await page.emulateMedia({ reducedMotion })
  await page.goto(grammarPath + slug + '/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
}

async function reachTenseExplanation(page: Page) {
  await openEpisode(page, 'tense-reference')
  await page.getByRole('button', { name: /发状态更新/ }).click()
  for (let step = 0; step < 3; step++) {
    await page.getByRole('button', { name: '查看推导', exact: true }).click()
  }
  await page.getByRole('button', { name: '看看明天的日程怎么写' }).click()
  await page.getByRole('button', { name: '用一条重启记录试试' }).click()
}

async function reachRewrite(page: Page, opening: RegExp) {
  await page.getByRole('button', { name: opening }).click()
  await page.getByRole('button', { name: '查看推导', exact: true }).click()
  await page.getByRole('button', { name: '给改写标出不可丢的事实' }).click()
  await page.getByRole('button', { name: '开始写自己的发布说明' }).click()
}

test('E6 点拨会使用时态解释，修改答案后可重新请求作者提示', async ({ page, isMobile }, testInfo) => {
  await reachTenseExplanation(page)
  const panel = page.getByRole('region', { name: '练习点拨' })
  const ask = panel.getByRole('button', { name: 'AI 点拨', exact: true })
  const answer = page.getByRole('textbox', { name: '我的时态解释' })
  await expect(ask).toBeDisabled()
  const attempt = '我用了现在完成时，因为 17:00 是统计截止点。'
  let requestBody: unknown
  await page.route(hintRoute, route => {
    requestBody = route.request().postDataJSON()
    return route.fulfill({
      json: { source: 'ai', criterion: 'reference', text: '你把 17:00 当成了截止点。题目里的交接是在几点？' },
    })
  }, { times: 1 })
  await answer.fill(attempt)
  expect(requestBody).toBeUndefined()
  if (isMobile) await ask.tap()
  else await ask.press('Enter')
  await expect(panel.getByRole('status')).toContainText('AI 提示 · 参照点')
  await expect(panel.getByRole('status')).toContainText('题目里的交接是在几点？')
  expect(requestBody).toEqual({ exercise: 'tense-reference', answer: attempt })
  await panel.screenshot({ path: testInfo.outputPath('tense-hint.png'), animations: 'disabled' })
  if (isMobile) {
    const feedback = await panel.getByText(/你把 17:00 当成了截止点/).boundingBox()
    const backToTop = await page.getByRole('button', { name: '返回顶部' }).boundingBox()
    expect(feedback).toBeTruthy()
    expect(backToTop).toBeTruthy()
    if (feedback && backToTop) expect(feedback.x + feedback.width).toBeLessThan(backToTop.x)
  }

  await answer.fill('我把交接时间当作统计截止点，再回看之前的两次重启。')
  await expect(panel.getByText('AI 提示 · 参照点')).toBeHidden()
  const mockResponse = page.waitForResponse(response => new URL(response.url()).pathname === grammarHelpPath)
  await ask.click()
  expect((await mockResponse).ok()).toBeTruthy()
  await expect(panel.getByRole('status')).toContainText('作者提示 · 参照点')
  await expect(panel.getByRole('status')).toContainText('如果 16:30 又重启了一次')
  await page.getByRole('button', { name: 'By 16:00, the worker had restarted twice.', exact: true }).click()
  await expect(page.getByRole('heading', { name: '交接记录的写法' })).toBeVisible()
  await page.getByRole('button', { name: '直接阅读', exact: true }).click()
  await expect(panel).toBeHidden()
  await expect(page.getByText(/用一两句话说明你选的时态/)).toBeVisible()
})

const rewriteCases = [
  {
    episode: 'E1',
    slug: 'five-patterns',
    exercise: 'revise-sentence-pattern',
    beat: 'drill',
    question: '动手改写｜评审记录',
    rubric: '仍要保留评审者对草稿的判断。',
    answer: 'The reviewers found the draft useful.',
    reasoning: '我判成 S + V + O + O，因为 found 后有两部分。',
    criterion: 'sentencePattern',
    label: '句型与补语',
    hint: '你保留了 useful。把它和 the draft 用 be 连起来试读，useful 搭配的是草稿，还是 found 的另一个宾语？',
    author: '把 the draft 和 useful 用 be 连起来试读。这个小句能帮你判断 useful 是第二个宾语，还是在补充说明草稿吗？',
    steps: ['A. 两个动词的性质不同', '认识五种基本句型', '先看及物与不及物', '能带两个宾语的动词', '另一种尾巴：补语', '补语也能挂在宾语后面', '动手：句型工作台'],
  },
  {
    episode: 'E2',
    slug: 'be-empty-verb',
    exercise: 'revise-be-participle',
    beat: 'payoff',
    question: '动手改写｜工作室门的两条记录',
    rubric: '观察记录只交代中午门的状态。',
    answer: 'The studio door was locked at ten by the caretaker. The studio door was locked at noon by the caretaker.',
    reasoning: '两句都用被动，以门为主语，只把时间换成中午。',
    criterion: 'participle',
    label: '分词的作用',
    hint: '你在中午那句也写了 by the caretaker。这样读者会以为中午又有人锁门，还是只知道门当时的状态？',
    author: '分开读两条。哪一句能让人找出锁门的人和时间，哪一句只说明巡查时看到了什么？',
    steps: ['描述状态：门当时是关着的', '把状态和动作放在一起比较', '再看两个带 -ing 的句子', '再试一个过去分词', '试着判断几条新句子', '看看这两种分析各能帮什么忙'],
  },
  {
    episode: 'E3',
    slug: 'noun-phrase-slots',
    exercise: 'revise-noun-phrase',
    beat: 'pronouns',
    question: '动手改写｜器材清单',
    rubric: '复数标记加在中心名词上',
    answer: 'two reusable waters bottle',
    reasoning: '我把 s 加在 water 上，因为有两份水。',
    criterion: 'nounPhrase',
    label: '名词短语结构',
    hint: '你把 s 加在了 water 上。清单上的 two 统计的是水，还是瓶子？',
    author: '清点时数的是哪样东西，你的复数标记有没有加在它的名称上？',
    steps: ['A. 第一句少了限定词', '看名词短语的构造', '可数与不可数', '形容词的两种位置', '代词：省略的代价'],
  },
  {
    episode: 'E4',
    slug: 'modifier-position',
    exercise: 'revise-modifier-position',
    beat: 'space',
    question: '动手改写｜周五发出的通知',
    rubric: '周五是通知发出的时间。',
    answer: 'Mina told Jo that Kai would check the links on Friday.',
    reasoning: '我把时间放在句尾，觉得这样能说明通知的时间。',
    criterion: 'scope',
    label: '范围与顺序',
    hint: 'on Friday 紧跟在 check the links 后。读者会把周五当作检查日吗？试着换一个位置再读。',
    author: '分别读 told 和 would check。读者最容易把你写的 on Friday 接在哪个动作后面？',
    steps: ['C. 两种都讲得通，没写清楚', '把 quietly 摆三个位置', '频率副词', '最有弹性的修饰语', '空间介词的视角'],
  },
  {
    episode: 'E5',
    slug: 'comparative-restore',
    exercise: 'revise-comparison',
    beat: 'drill',
    question: '动手改写｜两台电脑的续航',
    rubric: '两边都应该说同一项指标',
    answer: 'The battery life of the loaner laptop is longer than the demo laptop.',
    reasoning: '我直接用 the demo laptop，认为可以省掉 battery life。',
    criterion: 'comparison',
    label: '比较对象与对称',
    hint: '把你的 the demo laptop 放进 than 后的完整分句。读者补出来的是电脑，还是电脑的续航？',
    author: '把 than 后面补成一个完整的分句。补出来的主语和左边的 battery life 是同一种东西吗？',
    steps: ['A. 比较的对象不对称', '比较句其实是复句', '省略与倒装', 'than / as 不是关系词', '对称检查', '动手判断'],
  },
  {
    episode: 'E7',
    slug: 'participle-roles',
    exercise: 'revise-participle',
    opening: '看检查项卡片，找出哪项检查卡住了构建',
    rule: '换成过去分词再找一次',
    practice: '用一条园艺记录检验',
    question: '动手改写｜窗台标签',
    rubric: '清单记的是已经褪色的标签。',
    answer: 'The inventory lists two fading labels.',
    reasoning: '我用了 fading，因为它放在 labels 前面作修饰语。',
    criterion: 'participle',
    label: '分词的作用',
    hint: 'fading 确实放在 labels 前作修饰语。它描写的是还在褪色，还是题目说的已经褪色？',
    author: '把标签的状态展开成一个小句。按你的写法，这些标签还在褪色，还是已经褪色？',
  },
  {
    episode: 'E8',
    slug: 'active-passive-voice',
    exercise: 'revise-voice',
    opening: '写产物交接，追踪资源包更新到哪一步',
    rule: '比较正在做和已经做完',
    practice: '用上传进度做一次交接',
    question: '动手改写｜扫描进度',
    rubric: '八份都已处理完。',
    answer: 'All eight forms are being processed.',
    reasoning: '我改成了被动，让表单做主语。',
    criterion: 'sequence',
    label: '动作先后',
    hint: '你已经让表单做主语。are being processed 会让同事现在取走表单，还是继续等？',
    author: '假设同事现在要取走这八份表单。你的句子让人读出可以取走，还是仍需等待？',
  },
  {
    episode: 'E9',
    slug: 'modal-verbs',
    exercise: 'revise-modality',
    opening: '读操作手册，决定哪些步骤可以省',
    rule: '再看许可、能力和可能性',
    practice: '用一条导出说明试试',
    question: '动手改写｜上传规则',
    rubric: '不上传日志合规，上传未审核的截图违规。',
    answer: 'You mustn\'t upload the check logs, but you don\'t have to upload unreviewed screenshots.',
    reasoning: '我用了两个带否定的情态表达来提醒读者。',
    criterion: 'modality',
    label: '许可、义务与禁止',
    hint: '你对截图用了 don’t have to。按你的规则，有人主动上传一张未审核的截图，算违规吗？',
    author: '设想有人省略了日志，却上传了一张未审核的截图。照你的说明，他在哪一步违反了规则？',
  },
  {
    episode: 'E10',
    slug: 'conditional-mood',
    exercise: 'revise-counterfactual',
    opening: '写发布后复盘，上午的发布时段已经过去',
    rule: '看看现在也能用过去形式吗',
    practice: '换一条记录，分别判断条件和结果',
    question: '动手改写｜离线副本',
    rubric: '条件是昨天本可以做的事，结果是现在本可以看到的状态。',
    answer: 'If we had saved an offline copy yesterday, we could have opened the draft yesterday.',
    reasoning: '这是过去的假设，所以我把两个分句都写在昨天。',
    criterion: 'sequence',
    label: '动作先后',
    hint: '你的两个分句都写了 yesterday。题目希望读者知道在哪个时间点能查看原稿？',
    author: '分别给条件和结果标上「昨天」与「现在」。你的结果分句能让读者想到现在还能查看原稿吗？',
  },
  {
    episode: 'E11',
    slug: 'gerund-infinitive',
    exercise: 'revise-verb-pattern',
    opening: '写待办提醒，让同事记得重启',
    rule: '换一个动词试试',
    practice: '给新版预览写一句期待',
    question: '动手改写｜暂停整理照片',
    rubric: '暂停的是整理照片，核对文件名是停下来的目的。',
    answer: 'We stopped checking the filenames.',
    reasoning: '我觉得 stop 后总是接 -ing，所以改成了 checking。',
    criterion: 'verbPattern',
    label: '动词搭配与含义',
    hint: '用 stopped checking 时，读者会认为团队不再做什么？题目中核对文件名是被停下的事，还是停下来要做的事？',
    author: '先问团队停下的是哪件事，再问停下来想做哪件事。你的写法把「核对文件名」放进了哪一类？',
  },
  {
    episode: 'E12',
    slug: 'parallel-coordination',
    exercise: 'revise-parallelism',
    opening: '修功能清单，让三个动作排整齐',
    rule: '检查成对出现的连接词',
    practice: '把两项操作写进一句话',
    question: '动手改写｜功能说明',
    rubric: '检查链接和调整截图尺寸是两项不同的能力。',
    answer: 'The tool can both check the links and the screenshots.',
    reasoning: '我把 links 和 screenshots 放在同一层。',
    criterion: 'parallelism',
    label: '并列结构',
    hint: '你把链接和截图并列在 check 后面了。截图对应的动作在改写中出现了吗？',
    author: '把 both 和 and 后面的内容分别接到 The tool can 后面。两边各有一个完整的动作吗？',
  },
  {
    episode: 'E13',
    slug: 'subject-verb-agreement',
    exercise: 'revise-agreement',
    opening: '核对任务清单，看看是清单长还是任务长',
    rule: '看看两个带 number 的主语',
    practice: '看一条新的进度通知',
    question: '动手改写｜交接清单',
    rubric: '读者应该读出少了一整套说明。',
    answer: 'A set of instructions are missing from the folder.',
    reasoning: 'instructions 是复数，所以我保留了 are。',
    criterion: 'agreement',
    label: '主谓一致',
    hint: '你是照 instructions 的复数选的 are。先去掉 of instructions，剩下的主语有几个？',
    author: '暂时划掉 of instructions，再读一遍。现在你能看出谓语是跟哪个词搭配的吗？',
  },
  {
    episode: 'E14',
    slug: 'noun-clauses',
    exercise: 'revise-embedded-question',
    opening: '记录原因问题：为什么预览停了？',
    rule: '看看从句还能放在哪些位置',
    practice: '把待定操作写进交接单',
    question: '动手改写｜待确认的结束时间',
    rubric: '交接记录要确认的是结束时间。',
    answer: 'We need to confirm when does the export finish.',
    reasoning: '这是个时间问题，所以我保留了原来问句的语序。',
    criterion: 'wordOrder',
    label: '语序',
    hint: '你保留了 does the export。结合 confirm 后的用法，主语 the export 应该在哪个位置？',
    author: '先圈出 when 后面表示「导出」的主语。这个问题放进 confirm 后，还需要把 does 放在主语前吗？',
  },
  {
    episode: 'E15',
    slug: 'adverb-clauses',
    exercise: 'revise-adverb-clause',
    opening: '写行动安排：评审一结束就发布',
    rule: '再试条件、原因和让步',
    practice: '改清一条评审变更通知',
    question: '动手改写｜备用评审材料',
    rubric: '读者能从通知看出这种情况下团队不会分享 PDF 吗？',
    answer: 'We will share the PDF because the preview link is unavailable.',
    reasoning: '我用 because 来解释为什么要发 PDF。',
    criterion: 'relation',
    label: '逻辑关系',
    hint: 'because 把链接打不开写成了已知原因。原通知是在陈述现状，还是规定何时才发 PDF？',
    author: '如果预览链接可以打开，照你的句子，团队还会分享 PDF 吗？',
  },
  {
    episode: 'E16',
    slug: 'relative-clauses',
    exercise: 'revise-relative-clause',
    opening: '看验证清单，找出哪份报告没通过',
    rule: '看看逗号会让读者选中谁',
    practice: '用报告清单检验范围',
    question: '动手改写｜发布截图',
    rubric: '读者最后应只选中第二张图。',
    answer: 'The screenshots, which show the new menu, are ready to publish.',
    reasoning: '我用逗号补充了截图显示的内容。',
    criterion: 'scope',
    label: '范围与顺序',
    hint: '你的说明从 The screenshots 开始，逗号后的 which 看起来是在补充这组图。哪里把范围收到了第二张？',
    author: '试着根据你的从句在三张截图里选一选。读者能只选到第二张吗？',
  },
  {
    episode: 'E17',
    slug: 'inversion',
    exercise: 'revise-inversion',
    opening: '强调发布顺序，把 only after 放在句首',
    rule: '看看哪些句首成分会触发倒装',
    practice: '给操作手册写一条权限说明',
    question: '动手改写｜强调发布时点',
    rubric: '限制的是分享截图的时间。',
    answer: 'Only after do we check the list we can share the screenshots.',
    reasoning: '我在 Only after 后把 do 移到了 we 前。',
    criterion: 'wordOrder',
    label: '语序',
    hint: '你把 do 放进了时间从句。题目强调的是何时能分享，哪一部分是表达分享动作的主句？',
    author: '划开 Only after 带领的时间从句和「我们可以分享」的主句，哪一处才需要倒装？',
  },
  {
    episode: 'E18',
    slug: 'clause-reduction',
    exercise: 'reduce-clause',
    opening: '看两人分工的记录',
    rule: '看三类从句各自保留什么',
    practice: '用一条转述检验还原',
    question: '动手改写｜归档记录',
    rubric: 'Jo 中午检查链接，Kai 当天下午归档草稿。',
    answer: 'After checking the links at noon, Kai archived the draft that afternoon.',
    reasoning: '我保留了两个时间词，省去了第一个主语。',
    criterion: 'roles',
    label: '执行者与承受者',
    hint: '按你的写法，checking 会归给 Kai。原记录中是谁在中午检查链接？',
    author: '分别找出 checked 和 archived 的主语。',
  },
  {
    episode: 'E19',
    slug: 'reduced-relatives',
    exercise: 'reduce-relative',
    opening: '整理文件清单，只挑出 CI 生成的文件',
    rule: '往返比较完整句与短写法',
    practice: '核对另一份图片清单',
    question: '动手改写｜待上传照片',
    rubric: '照片是被编辑挑选的，中午前发生的是挑选。',
    answer: 'The photos selected by the editor are ready to upload before noon.',
    reasoning: '我把时间放到句末，让主句更顺一些。',
    criterion: 'sequence',
    label: '动作先后',
    hint: 'before noon 现在紧跟 upload。中午前发生的是挑选还是上传？',
    author: '看看时间短语离哪个动作更近。',
  },
  {
    episode: 'E20',
    slug: 'reduced-noun-clauses',
    exercise: 'reduce-noun',
    opening: '整理交接，说明 Kai 改过配置',
    rule: '看疑问词后怎样接不定式',
    practice: '用另一条待定操作检验',
    question: '动手改写｜要不要重跑预览检查',
    rubric: '读者能看出重跑仍未决定吗？',
    answer: 'Mina is deciding whether to rerun the preview check.',
    reasoning: '我用了 whether to，保留还没决定的意思。',
    criterion: 'roles',
    label: '执行者与承受者',
    hint: 'whether to 留下了选择。现在读者还能从哪里知道可能重跑的人是 Jo？',
    author: '把「是否重跑」展开成有主语的小句。',
  },
  {
    episode: 'E21',
    slug: 'reduced-adverb-clauses',
    exercise: 'reduce-adverb',
    opening: '修复结果摘要，记录测试通过',
    rule: '比较时间和条件的减化',
    practice: '试着写清重启前的条件',
    question: '动手改写｜预览何时显示旧摘要',
    rubric: '预览没刷新时，旧摘要还会继续显示吗？',
    answer: 'When refreshed, the preview will keep showing the old summary.',
    reasoning: '我保留了被动分词，把连接词改短。',
    criterion: 'relation',
    label: '逻辑关系',
    hint: 'When refreshed 描述刷新时的结果。原句说的是哪种情况下旧摘要仍会显示？',
    author: '设想预览一直没刷新。',
  },
] as const

for (const task of rewriteCases) {
  test(`${task.episode} 根据改写和理由点拨，可继续编辑并使用作者提示`, async ({ page, isMobile }, testInfo) => {
    // Keep one full-motion walkthrough and check the hint animation in every episode.
    await openEpisode(page, task.slug, task.episode === 'E2' ? 'no-preference' : 'reduce')
    const editor = page.getByRole('region', { name: '改写草稿', exact: true })
    const question = 'beat' in task ? page.getByRole('heading', { name: task.question }) : page.getByText(task.question, { exact: true })
    await expect(question).toBeHidden()
    await expect(editor).toBeHidden()
    const steps = 'steps' in task ? task.steps : [task.opening, '查看推导', task.rule, task.practice]
    for (const label of steps) {
      await page.getByRole('button', { name: label, exact: true }).click()
    }
    await expect(question).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    const answer = editor.getByRole('textbox', { name: '我的英文改写' })
    const reasoning = editor.getByRole('textbox', { name: '我的改写理由' })
    const panel = page.getByRole('region', { name: '练习点拨' })
    const status = panel.getByRole('status')
    const ask = panel.getByRole('button', { name: 'AI 点拨', exact: true })
    let submitted: unknown
    await page.route(hintRoute, route => {
      submitted = route.request().postDataJSON()
      return route.fulfill({ json: { source: 'ai', criterion: task.criterion, text: task.hint } })
    }, { times: 1 })

    await answer.fill(task.answer)
    await expect(ask).toBeDisabled()
    await reasoning.fill(task.reasoning)
    expect(submitted).toBeUndefined()
    if (isMobile) await ask.tap()
    else await ask.press('Enter')
    await expect(status).toContainText(`AI 提示 · ${task.label}`)
    await expect(status).toContainText(task.hint)
    expect(submitted).toEqual({ exercise: task.exercise, answer: task.answer, reasoning: task.reasoning })
    await expect(status.locator('[data-content-reveal="inline"] > .content-reveal-body')).toHaveCSS('animation-name', 'reveal-content')
    if (['E2', 'E10', 'E17', 'E21'].includes(task.episode)) {
      await page.locator('.lesson-rewrite-draft').screenshot({ path: testInfo.outputPath('rewrite-hint.png'), animations: 'disabled' })
    }

    const revisedReason = task.reasoning + ' 我想对照题目再检查一次。'
    await reasoning.fill(revisedReason)
    await expect(status).toBeEmpty()
    const response = page.waitForResponse(reply => new URL(reply.url()).pathname === grammarHelpPath)
    await ask.click()
    expect((await response).ok()).toBeTruthy()
    await expect(status).toContainText(`作者提示 · ${task.label}`)
    await expect(status).toContainText(task.author)
    await page.getByRole('button', { name: '直接阅读', exact: true }).click()
    await expect(editor).toBeHidden()
    await expect(question).toBeVisible()
    const scene = page.locator(`[data-lesson-beat="${'beat' in task ? task.beat : 'transfer'}"]`)
    await expect(scene.getByText('自查', { exact: true })).toBeVisible()
    await expect(scene.getByText(task.rubric)).toBeVisible()
    await page.getByRole('button', { name: '交互阅读', exact: true }).click()
    await expect(answer).toHaveValue(task.answer)
    await expect(reasoning).toHaveValue(revisedReason)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    await page.reload()
    await expect(answer).toHaveValue(task.answer)
    await expect(reasoning).toHaveValue(revisedReason)
  })
}

test('E22 点拨只发送当前路线草稿和理由，异常回复时保留草稿并显示作者提示', async ({ page }, testInfo) => {
  await openEpisode(page, 'release-rewrite')
  await reachRewrite(page, /写团队交接/)
  const panel = page.getByRole('region', { name: '练习点拨' })
  const ask = panel.getByRole('button', { name: 'AI 点拨', exact: true })
  const editor = page.getByRole('region', { name: '结业改写草稿' })
  const rewrite = editor.getByRole('textbox', { name: '新版英文说明' })
  const reasoning = editor.getByRole('textbox', { name: '我的改写理由' })
  await expect(ask).toBeDisabled()

  const handoffDraft = 'We updated the config and reran only the checks that failed before noon.'
  const handoffReason = '我把更新和重跑写成并列。'
  await rewrite.fill(handoffDraft)
  await reasoning.fill(handoffReason)
  const handoff = page.waitForRequest(request => new URL(request.url()).pathname === grammarHelpPath)
  await page.route(hintRoute, route => route.fulfill({
    json: { source: 'ai', criterion: 'roles', text: '你用了两次动作共享的 We。两个动作在交接记录里由同一组完成吗？' },
  }), { times: 1 })
  await ask.click()
  expect((await handoff).postDataJSON()).toEqual({ exercise: 'rewrite-handoff', answer: handoffDraft, reasoning: handoffReason })
  await expect(panel.getByRole('status')).toContainText('AI 提示 · 执行者与承受者')
  await expect(panel.getByRole('status')).toContainText('两个动作在交接记录里由同一组完成吗？')
  await page.getByRole('button', { name: '从头来过' }).click()

  await reachRewrite(page, /写读者公告/)
  await expect(rewrite).toHaveValue('')
  await expect(reasoning).toHaveValue('')
  const releaseDraft = 'The config was updated. We reran all the checks.'
  await rewrite.fill(releaseDraft)
  await reasoning.fill('为了让步骤更清楚，我拆成了两句。')
  await page.route(hintRoute, route => route.fulfill({ contentType: 'text/html', body: 'Proxy unavailable' }), { times: 1 })
  const release = page.waitForRequest(request => new URL(request.url()).pathname === grammarHelpPath)
  await ask.click()
  expect((await release).postDataJSON()).toEqual({
    exercise: 'rewrite-release', answer: releaseDraft, reasoning: '为了让步骤更清楚，我拆成了两句。',
  })
  await expect(panel.getByRole('status')).toContainText('作者提示 · 范围与顺序')
  await expect(panel.getByRole('status')).toContainText('中午前失败的那组检查')
  await expect(rewrite).toHaveValue(releaseDraft)
  await panel.screenshot({ path: testInfo.outputPath('rewrite-hint.png'), animations: 'disabled' })

  await ask.click()
  await expect(panel.getByRole('status')).toContainText('作者提示 · 范围与顺序')
  await page.getByRole('button', { name: '查看范文与自查表' }).click()
  await expect(page.getByRole('heading', { name: '四项自查，每项能从文中恢复就得一分' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})
