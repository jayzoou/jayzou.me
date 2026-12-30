import { chapterSets, studyChapter, studyPath } from '../../../shared/ai/chapters.js'
import { readingLinks } from '../../../shared/ai/readingLinks.js'
import { type Study, bridges, diagnosisGoal, diagnosisTarget, lessonFor, terms, vueTopic } from '../../../shared/ai/study.js'
import { readingPages, getArticle, getArticleEntry, type Article } from '../../content/catalog.ts'

export const published = (path: string) => {
  const key = path.replace(/\/$/, '')
  const chapter = studyChapter(key)
  const article = getArticle(studyPath(key))
  if (article?.status !== 'published') return
  // Preserve topic identities for per-chapter completion, but only link to the public article.
  return chapter ? { ...article, title: chapter.title, path: key } : article
}
const slug = (path: string) => path.slice('/posts/'.length)
export type Step = { article: Article; relation: string; reason: string; task: string; anchor: string }

export function stepsFor(plan: Study): Step[] {
  const target = published(plan.target)
  if (!target) return []
  if (plan.topic === 'diagnosis' && plan.target === diagnosisTarget)
    return [{ article: target, relation: '练习', reason: '', task: diagnosisGoal, anchor: 'rag-number' }]
  const steps: Step[] = []
  const limit = Math.min(5, Math.max(1, Math.floor(plan.minutes / 5)))
  const add = (path: string, relation: string, reason: string) => {
    const article = published(path)
    if (!article || plan.omit.includes(article.path) || steps.some(s => s.article.path === article.path) || steps.length >= limit) return
    const topic = plan.target === '/posts/frontend/rendering' ? 'ssr' : plan.topic
    const task = lessonFor(slug(article.path), topic)
    steps.push({ article, relation, reason, task: task?.[2] ?? article.description,
      anchor: task ? 'heading-' + task[plan.practice ? 1 : 0] : '' })
  }
  const category = getArticleEntry(target.path)?.category
  const series = category?.articles.filter(a => a.status === 'published'
    && target.series && a.series?.id === target.series.id) ?? []
  const position = series.indexOf(target)
  if (plan.level === 'beginner' && limit > 1 && !plan.practice) {
    const edge = bridges.find(([from, to]) => to === slug(target.path)
      && (plan.topic !== 'ssr' || from === 'frontend/rendering'))
    const prior = series[position - 1]
    if (edge) add('/posts/' + edge[0], '前置', edge[2])
    else if (prior) add(prior.path, '回顾', '从同系列的上一篇补齐背景。')
  }
  add(target.path, plan.practice ? '练习' : '重点', '')
  // Follow explicit links before falling back to adjacent articles in the series.
  const queue = [slug(target.path)]
  const seen = new Set(queue)
  // Keep a curated reading path together before taking branches from earlier steps.
  for (const links of [readingLinks, bridges]) {
    for (const current of queue) {
      if (steps.length >= limit) break
      for (const [from, to, reason] of links) {
        if (from !== current || seen.has(to) || !published('/posts/' + to)) continue
        seen.add(to)
        queue.push(to)
        add('/posts/' + to, current === slug(target.path) ? '关联' : '延伸', reason)
      }
    }
  }
  for (const item of series.slice(position + 1)) add(item.path, '同系列', '沿目录顺序继续阅读。')
  return steps
}

export function targetFor(text: string) {
  const goal = text.split(/想学|想看|目标是|准备学|学习目标/).at(-1) || text
  for (const group of chapterSets) {
    const chapter = group.chapters.find(ch => goal.includes(ch.title))
    if (chapter) return published(group.path + '/' + chapter.slug)
  }
  const title = readingPages.filter(a => a.status === 'published' && goal.toLowerCase().includes(a.title.toLowerCase()))
    .sort((a, b) => b.title.length - a.title.length)[0]
  const term = terms.find(([pattern]) => pattern.test(goal))?.[1]
  return title ?? (term ? published('/posts/' + term) : undefined)
}

export function preference(target: string, text = ''): Study {
  const duration = text.match(/(\d{1,3}|五|十|十五|二十|三十)\s*(?:分钟|min)/i)?.[1]
  const numbers: Record<string, number> = { 五: 5, 十: 10, 十五: 15, 二十: 20, 三十: 30 }
  let topic: Study['topic']
  if (target === '/posts/vue') topic = vueTopic(text)
  if (target === '/posts/algorithm') {
    if (/回溯|剪枝/.test(text)) topic = 'backtracking'
    else if (/动态规划|带权区间调度|\bDP\b/i.test(text)) topic = 'dp'
  }
  return { target, topic, level: /有基础|熟悉|学过|进阶|掌握|基础不错|会写/.test(text) && !/没有基础|没学过/.test(text) ? 'familiar' : 'beginner',
    minutes: Math.max(1, Math.min(60, duration ? numbers[duration] ?? Number(duration) : /半小时/.test(text) ? 30 : 15)),
    practice: /练习|动手|实操|实战|做题|先练|怎么练/.test(text), omit: [] }
}

export function studyIntent(text: string) {
  if (/不要.*(?:规划|路线|计划)|(?:打开|带我|开始).*导览|别给.*卡片|不要卡片|只(?:要|用)(?:纯)?文字/.test(text)) return
  if (/^(?:我想|帮我|请)?(?:继续学习|接着学|恢复进度|上次学到哪|我学到哪|继续上次的?学习)/.test(text)) return 'resume'
  if (/接下来(?:该|应该)?(?:学|读|看)|学完.*(?:学|读|看)什么|下一篇(?:读|学|看)什么|关联文章|前置知识/.test(text)) return 'related'
  if (/学习(?:路[线径]|计划|顺序|安排)|(?:怎么|如何|从哪)(?:开始)?(?:系统)?学|(?:想学|入门|零基础|新手).*(?:分钟|路线|路径|入门|从哪|怎么练)|分钟.*(?:想学|想看|学习|入门|练习)|(?:规划|安排|推荐).*(?:路线|路径|学习计划)|系统学|(?:^|[，,。])(?:我|现在)?想学(?:习)?[^，。！？?]{1,24}[？?]?$|怎么入门|学习规划|怎么安排.*(?:学习|阅读)/.test(text)) return 'plan'
}

export function samePlan(a: Study, b?: Study) {
  return a.target === b?.target && a.topic === b.topic && a.minutes === b.minutes && a.level === b.level && a.practice === b.practice
    && a.omit.join(',') === b.omit.join(',')
}

// Keep ordinary explanations, explicit reading plans and existing experiments on their own paths.
function wantsDiagnosis(text: string, focus?: string) {
  const q = text.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
  if (/不要|不想|不用|别给|只讲|只要文字|只用文字|纯文字|学习路线|学习计划|阅读路线|练习路线|导览|只看原文|只看文章|只想读|打开.*实验|(?:推荐|找|有哪些).*文章/.test(q)) return false
  const practice = /短练|练习|练一练|做题|出[一两道个]*题|测一测|考考我|怎么练/.test(q)
  const citation = /引用|错引|漏召回|编号|原文没找到|没找到原文/.test(q)
  const rag = /\brag\b|检索增强/.test(q) || (/召回|图书馆/.test(q) && citation) || (focus === diagnosisTarget && !targetFor(text))
  const confused = /分不清|搞不清|总是?混|容易混|弄混|搞混|区分不了/.test(q)
  const contrast = /(?:没|未|找不|漏|缺).{0,6}(?:找到|原文|资料|召回)|漏召回/.test(q) && /错引|引错|引用|编号/.test(q)
  if ((confused || practice) && (contrast || (rag && citation))) return true
  return practice && rag && !/向量|入库|切分|重排|混合检索|embedding|智能体|agent|召回率|精确率/.test(q)
}

export function studyRequest(text: string, focus?: string, prior?: Study, previous?: Study) {
  if (wantsDiagnosis(text, focus) && published(diagnosisTarget)) {
    const plan = preference(diagnosisTarget, text)
    if (/知道.*流程|了解.*流程|懂.*流程/.test(text) && !/零基础|新手|不知|不了解|不懂/.test(text)) plan.level = 'familiar'
    return { plan: { ...plan, topic: 'diagnosis' as const, minutes: plan.minutes < 10 ? 5 : 10, practice: true }, intent: 'diagnosis' }
  }
  const intent = studyIntent(text)
  if (!intent && !previous) return
  const named = targetFor(text)
  if (previous && (!named || named.path === previous.target) && /^(?:太难了?|简单点|换个简单的|我有基础|时间太长|太长了?|只有|我只有|改成|换成|先动手|先练习|想做题|先理解|先看原理)/.test(text)
    && !/不要卡片|只要文字/.test(text)) {
    const change = preference(previous.target, text)
    const easier = /太难|简单/.test(text)
    const plan = { ...previous }
    if (easier) { plan.level = 'beginner'; plan.minutes = Math.max(plan.minutes, 10); plan.practice = false; plan.omit = [] }
    if (/有基础/.test(text)) plan.level = 'familiar'
    if (/分钟|半小时|min/.test(text)) plan.minutes = change.minutes
    if (/太长/.test(text)) plan.minutes = Math.min(5, plan.minutes)
    if (change.practice) plan.practice = true
    if (/先理解|先看原理/.test(text)) plan.practice = false
    if (plan.topic === 'diagnosis') {
      if (/先理解|先看原理/.test(text)) plan.topic = undefined
      else {
        plan.minutes = plan.minutes < 10 ? 5 : 10
        plan.practice = true
      }
    }
    if (!samePlan(plan, previous) && stepsFor(plan).length) return { plan, intent: 'adjust' }
  }
  if (!intent) return
  if (intent === 'resume') return { plan: prior, intent }
  const relative = /^(?:帮我)?(?:规划|制定|安排|推荐)?(?:一个|一条|一下)?学习(?:路线|计划|路径)[？?。]?$/.test(text) || intent === 'related' || /这篇|这个|它|上面|刚才|围绕/.test(text)
  const target = named ?? (relative && focus ? published(focus) : intent === 'related' && prior ? published(prior.target) : undefined)
  if (!target) return { intent }
  const plan = preference(target.path, text)
  if (intent === 'plan' && prior && prior.target === target.path) {
    if (!/分钟|min|半小时/.test(text)) plan.minutes = prior.minutes
    if (!/基础|熟悉|学过|进阶|掌握|新手|入门/.test(text)) plan.level = prior.level
    if (!plan.practice && !/原理|理解|阅读/.test(text)) plan.practice = prior.practice
  }
  if (intent === 'related' && !/前置知识/.test(text)) {
    plan.level = 'familiar'
    plan.omit = [target.path]
    if (!stepsFor(plan).length) {
      plan.level = 'beginner'
      plan.omit = []
    }
  }
  return { plan, intent }
}
