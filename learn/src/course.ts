import {transferUnits} from './transferPaths'
import {researchUnits} from './researchPaths'
import {evidenceUnits} from './evidencePaths'
import { coachOverview, coachUnits } from './coachPaths'
import { inputs, foundationQuestions } from './foundation'
import { markdownUnits } from './markdownUnits'
import { retrievalQuestions } from './retrievalPaths'
export const siteName = 'Jay 的学习实验室'
export const course = '做一个可靠的 AI 对话框'
export const overview = '/courses/reliable-chat/'
export const blog = 'https://jayzou.me'

const context = {
  id: 'context', path: '/concepts/context/', title: '上下文', term: 'Context',
  question: '聊天记录还在，AI 怎么忘了？',
  definition: '模型这次回答时能参考的输入信息，叫作上下文。',
} as const
export const concepts = [context]
export type Concept = typeof concepts[number]

export const units = [
  { id: 'start', title: '搭出能收发消息的对话框', topic: '输入框、消息列表与发送', goal: '从空页面开始，让阿橘接住第一句话。' },
  { id: 'chunks', title: '让回复逐段出现', topic: '流式显示与追加', goal: '把整句换成一段段文字，保留在同一个气泡里。', labTitle: '气泡为什么只剩一个「货」？' },
  {
    id: 'stream', title: '让阿橘记住上轮对话', topic: '多轮上下文与断流', goal: '让追问带上历史，排除中途断开的问答。',
    labTitle: '断在「青梧」后面', concept: context,
    example: '假如阿橘刚说完「你好青梧」，连接就在结束标记到达前断了。按这里的保存规则，气泡会留下来，下一次追问却不会带上这轮问答。',
    check: '追问后展开「本次请求」，找一找代号。',
    labCheck: '对照正常结束，看看下一轮多发了哪两条消息。',
  },
  { id: 'lost-ack', title: '确认回复真的存下来了', topic: '保存与回执', goal: '没有收到确认时，查清本次操作有没有写入。', labTitle: '写入成功，回执没到' },
  { id: 'conflict', title: '保护两个窗口里的修改', topic: '并发写入与草稿恢复', goal: '识别版本冲突，读回最新对话，再处理手上的草稿。', labTitle: '两个标签页都从版本 4 开始' },
  { id: 'challenge', title: '验收你的 AI 对话框', topic: '成品试用与结课挑战', goal: '在成品里复测故障，再独立排查三份超时的评分。' },
] as const

export const libraryUnits = [
  { id: 'import', version: 1, title: '导入图书馆指南', topic: '原文与段落编号', goal: '从一个空页面开始，把指南拆成能找回原文的段落。' },
  { id: 'search', version: 2, title: '按问题找出相关段落', topic: '关键词检索与排序', goal: '把问题里的周日换成周六，看候选段落如何变化。', labTitle: '排第一的段落能回答吗？', experiment: 'retrieve' },
  {
    id: 'request', version: 3, title: '把原文放进请求', topic: '上下文与证据', goal: '保留同一份检索结果，只改发给模型的资料。',
    concept: context,
    example: '页面上找到了「周日 9:00–17:00」，但如果只把问题发给阿橘，它就没法根据指南核实时间。',
    check: '试着拿掉原文，对照本次请求里的 evidence。再放回去，看回答怎么变。',
  },
  { id: 'citations', version: 4, title: '让每条引用指回原句', topic: '引用、定位与核对', goal: '从回答中的编号跳回原文，抓住把周六时间写给周日的错误。', labTitle: '编号对了，时间却错了', experiment: 'check' },
  { id: 'verify', version: 5, title: '用缺失和矛盾的信息验收', topic: '证据不足与冲突处理', goal: '换一份指南，验证能回答、缺资料和说法冲突三种情况。' },
] as const
export type LibraryUnit = typeof libraryUnits[number]
export type Unit = typeof units[number] | LibraryUnit
export type ReferencingUnit = Extract<Unit, { concept: Concept }>
export type Id = Unit['id']
export type BuildId = Exclude<typeof units[number]['id'], 'challenge'>
export type LabId = Exclude<BuildId, 'start'>
export const chat = { key: 'reliable-chat', title: course, short: '对话框', overview, units } as const
export const library = {
  key: 'grounded-answers', title: '做一个能核对出处的 AI 助手', short: '知识库',
  overview: '/courses/grounded-answers/', units: libraryUnits,
} as const
export const projects = [chat, library]
export type Project = typeof projects[number]
export const allUnits = [...units, ...libraryUnits]
export const projectTasks = allUnits.filter(u => u.id !== 'challenge')
export const projectFor = (id: Id) => libraryUnits.some(u => u.id === id) ? library : chat
export const labs = allUnits.filter(unit => 'labTitle' in unit)
export const href = (id: Id) => projectFor(id).overview + id + '/'
export const labHref = (id: typeof labs[number]['id']) => '/labs/' + id + '/'
export const number = (id: Id) => String(projectFor(id).units.findIndex(u => u.id === id) + 1).padStart(2, '0')

// IDs belong to the learning record, never to the display order or the download filename.
type Renderer = 'project' | 'input' | 'markdown' | 'coach' | 'retrieval' | 'research' | 'evidence' | 'transfer'
type Entry = { id: string; path: string; title: string }
export type LessonEntry = Entry & {
  group: string; uid: string; renderer: Renderer; index: number; optional: boolean
  taskIds: string[]
}
export type CourseGroup = { key: string; title: string; short: string; lessons: LessonEntry[] }
function tasksFor(path: string) {
  return Object.values(foundationQuestions).flatMap(q => {
    if (q.path.split('#')[0] !== path) return []
    const task = new URL(q.lab, 'https://learn.invalid').searchParams.get('lesson')
    if (!task) throw Error('课节缺少实作标识 ' + path)
    return [task]
  })
}

function entries(group: string, renderer: Renderer, items: readonly Entry[], optional = false): LessonEntry[] {
  return items.map(({ id, title, path }, index) => {
    const tasks = tasksFor(path)
    if (renderer === 'project' && id !== 'challenge') tasks.unshift(id)
    if (renderer === 'project' && id === 'verify') tasks.push('rag-diagnosis')
    if (renderer === 'retrieval') tasks.push('rag-ranking')
    return { id, title, path, group, uid: group + '/' + id, renderer, index, optional, taskIds: [...new Set(tasks)] }
  })
}

const transfer = transferUnits.map((row, index) => ({
  ...entries(row.group, 'transfer', [row])[0], index,
}))
const evidence = evidenceUnits.map((row, index) => {
  const optional = row.id === 'versions'
  return { ...entries(optional ? library.key : 'retrieval-decisions', 'evidence', [row], optional)[0], index }
})
const extensions = evidence.filter(u => u.optional)
const topic = (key: string, title: string, lessons: LessonEntry[]) => ({ key, title, short: title, lessons })
export const courseGroups: CourseGroup[] = [
  ...projects.map(project => ({
    key: project.key, title: project.title, short: project.short,
    lessons: [...entries(project.key, 'project', project.units.map(unit => ({ ...unit, path: href(unit.id) }))),
      ...(project === library ? extensions : [])],
  })),
  topic('model-input', '模型输入', entries('model-input', 'input', inputs)),
  topic('streaming-markdown', '流式 Markdown', entries('streaming-markdown', 'markdown', markdownUnits)),
  topic('interview-coach', coachOverview.title, entries('interview-coach', 'coach', coachUnits)),
  topic('retrieval-decisions', '检索决策', [
    ...entries('retrieval-decisions', 'retrieval', [
      { id: 'filter', ...retrievalQuestions['rag-score-boundary'] },
      { id: 'ranking', ...retrievalQuestions['rag-frozen-ranking'] },
    ]),
    ...evidence.filter(u => !u.optional),
  ]),
  topic('research-agent', '调研 Agent', entries('research-agent', 'research', researchUnits)),
  ...[['python-lab', 'Python 问答'], ['attention-lab', '注意力与生成'], ['interview-lab', '系统设计与模拟面试']]
    .map(([key, title]) => topic(key, title, transfer.filter(u => u.group === key))),
]
export const lessons = courseGroups.flatMap(group => group.lessons)
export const studioIds = new Set(lessons.flatMap(u => u.taskIds))
export const groupFor = (key: string) => {
  const group = courseGroups.find(g => g.key === key)
  if (!group) throw Error('未知课程 ' + key)
  return group
}
export const lessonAt = (path: string) => lessons.find(u => u.path === path)
export const progressKey = (group: { key: string }) => 'jay.learn.' + group.key + '.v1'
export const paths = ['/', '/practice/', '/projects/', '/backup/', ...projects.map(p => p.overview),
  coachOverview.path, ...lessons.map(u => u.path), '/labs/', ...labs.map(u => labHref(u.id)), ...concepts.map(c => c.path)]

export function route(path: string) {
  const lab = path.startsWith('/labs/')
  const lesson = lessonAt(path)
  const unit = lesson?.renderer === 'project' ? allUnits.find(u => u.id === lesson.id) : labs.find(u => labHref(u.id) === path)
  const project = unit ? projectFor(unit.id) : projects.find(p => p.overview === path)
  const concept = concepts.find(c => c.path === path)
  return { lab, unit, concept, project, lesson }
}

export function titleFor(path: string) {
  if (path === '/backup/') return '备份学习记录 · ' + siteName
  if (path === coachOverview.path) return coachOverview.title + ' · ' + siteName
  if (path === '/practice/') return '面试练习 · ' + siteName
  if (path === '/projects/') return '项目实作 · ' + siteName
  const { lab, unit, concept, project, lesson } = route(path)
  if (concept) return concept.title + ' · ' + concept.term + ' · ' + siteName
  const title = lab && unit && 'labTitle' in unit ? unit.labTitle : lesson?.title ?? (lab ? '实验室' : project?.title ?? '你想做出什么？')
  return (lab && unit ? '实验 · ' : '') + title + ' · ' + siteName
}
