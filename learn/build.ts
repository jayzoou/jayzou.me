import { checkPublicLinks, publicPaths } from '../shared/ai/learningLinks'
import { learningScope } from '../shared/ai/learningScopes'
import bank from './src/practice/bank.json'
import { relation } from './src/practice/links'
import { foundationQuestions } from './src/foundation'
import { retrievalQuestions } from './src/retrievalPaths'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'vite'
import { courseGroups, lessons, paths, projectTasks, studioIds, titleFor } from './src/course'
import { exercises } from './src/studio/foundationTasks'
import { task } from './src/studio/ragTask'
import { rankTask } from './src/studio/rankTask'

// Catch broken links at build time, without shipping task implementations on the homepage.
const tasks = [...projectTasks.map(u => u.id), ...exercises.map(t => t.slug), task.slug, rankTask.slug]
if (new Set(paths).size !== paths.length || new Set(lessons.map(u => u.uid)).size !== lessons.length ||
    courseGroups.some(g => !g.lessons.length || g.lessons.some(u => u.group !== g.key)) ||
    new Set(courseGroups.map(g => g.key)).size !== courseGroups.length) throw Error('课程或课节标识、路径冲突')
if (new Set(tasks).size !== tasks.length || tasks.length !== studioIds.size || tasks.some(id => !studioIds.has(id)))
  throw Error('课节实作与编辑器任务不一致')

const mappings = [...Object.keys(foundationQuestions), ...Object.keys(retrievalQuestions),
  ...bank.filter(q => q.unit !== undefined).map(q => q.contentId)]
if (new Set(mappings).size !== mappings.length || mappings.length !== bank.length ||
  new Set(bank.map(q => q.contentId)).size !== bank.length || bank.some(q => q.id !== q.contentId))
  throw Error('公开题标识或课节关系冲突')
const targets = bank.map(q => {
  const link = relation(q).effective
  if (!link || !link.tasks.length || link.path.split('#')[0] !== link.lesson.path)
    throw Error('公开题缺少有效课节或实作 ' + q.id)
  const scope = learningScope(q.contentId)
  if (!scope || (scope.role === '辅助实作' && !scope.check)) throw Error('缺少实作考查范围 ' + q.id)
  return { ...link, check: scope.check?.anchor }
})

checkPublicLinks(publicPaths)
for (const link of publicPaths) {
  const path = link.lesson.split('#')[0]
  const unit = lessons.find(l => l.path === path)
  if (!unit || (link.task && !unit.taskIds.includes(link.task))) throw Error('跨站课节或实作无效 ' + link.lesson)
  if (link.question) {
    const seed = bank.find(q => q.contentId === link.question)
    const target = seed && relation(seed).effective
    if (!target || target.lesson !== unit || !link.task || !target.tasks.includes(link.task))
      throw Error('公开题与跨站路径不匹配 ' + link.question)
  }
}

const isPublic = process.argv.includes('--public')
const mode = isPublic ? 'public' : 'production'
const output = isPublic ? '../build/learn-public' : '../build/learn'
const renderer = output + '-render'
const client = await build({ mode })
await build({ mode, build: { ssr: 'src/server.tsx', outDir: renderer } })
const { render } = await import(renderer + '/server.js')
const template = await readFile(join(output, 'index.html'), 'utf8')
const shell = isPublic ? template.replace('<head>', `<head>
    <meta name="learn-edition" content="public">
    <meta name="referrer" content="no-referrer">
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'">`) : template
for (const path of paths) {
  const body: string = await render(path)
  for (const link of targets.filter(t => t.lesson.path === path)) {
    if (link.check && body.split('id="' + link.check + '"').length !== 2)
      throw Error('专项验证锚点缺失或重复 ' + path + '#' + link.check)
    const anchor = link.path.split('#')[1]
    if (anchor && !body.includes('id="' + anchor + '"')) throw Error('缺少练习锚点 ' + link.path)
  }
  if (body.includes('name="learn-mode"') || shell.includes('name="learn-mode"'))
    throw Error('静态站不能带有个人模式标记')
  for (const link of publicPaths.filter(item => item.lesson.split('#')[0] === path)) {
    const anchor = link.lesson.split('#')[1]
    if (anchor && !body.includes('id="' + anchor + '"')) throw Error('缺少跨站锚点 ' + link.lesson)
    if (!body.includes('href="https://jayzou.me' + link.article + '"')) throw Error('缺少回到文章的入口 ' + path)
  }
  const dir = join(output, path)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'index.html'), shell
    .replace(/<title>.*?<\/title>/, () => '<title>' + titleFor(path) + '</title>')
    .replace('<!--learn-->', () => body))
}

if (isPublic) {
  if (!('output' in client)) throw Error('无法核对公开资源清单')
  const names = [
    ...paths.map(path => join('.', path, 'index.html')),
    ...client.output.map(asset => asset.fileName).filter(name => name !== 'index.html'),
  ]
  const files = await Promise.all(names.map(async name =>
    [name, createHash('sha256').update(await readFile(join(output, name))).digest('hex')]))
  await writeFile(join(renderer, 'expected.json'), JSON.stringify(Object.fromEntries(files)))
}
