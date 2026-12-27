import { LessonActions } from './practice/Daily'
import { ArrowRight, Bookmark, Check } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { coachOverview } from './coachPaths'
import { courseGroups, groupFor, lessons, progressKey, type CourseGroup, type LessonEntry } from './course'
import { done, resumeLesson, useCourse, type State } from './progress'
import { savedTasks } from './records'
import { History } from './RecordStatus'
import './directory.css'

type States = Record<string, State | undefined>
function count(group: CourseGroup, state?: State) {
  const required = group.lessons.filter(u => !u.optional)
  return required.filter(u => state && done(state, u)).length + ' / ' + required.length
}

export function Continue({ states }: { states: States }) {
  const candidates = courseGroups.flatMap(group => {
    const state = states[group.key]
    if (!state?.visited.length) return []
    const next = resumeLesson(group, state)
    return next ? [{ group, next, time: state.lastStudied }] : []
  })
  if (!candidates.length) return null
  const latest = Math.max(...candidates.map(item => item.time ?? 0))
  const choices = candidates.filter(item => !item.time || item.time === latest)
  return <div className="resume-options">
    {choices.length > 1 && <small>无法确定哪一门学得更晚，请选一节接着学。</small>}
    {choices.map(({ group, next }) => <a key={next.uid} className="resume-project" href={next.path}>
      继续学习 · {group.short} · {next.optional ? '选学' : '第 ' + (group.lessons.indexOf(next) + 1) + ' 节'} · {next.title}<ArrowRight size={16}/>
    </a>)}
  </div>
}

const introductions: Record<string, string> = {
  'model-input': '模型拿到了什么', 'streaming-markdown': '流式 Markdown',
  'research-agent': '跟着一次调研走六节课', 'retrieval-decisions': '01 阈值会删掉什么',
  'python-lab': '用 Python 重做一次问答', 'attention-lab': '从注意力到第一段文字',
  'interview-lab': '四区模拟面试',
}

export function Directory({ states }: { states: States }) {
  const [tasks, setTasks] = useState<string[]>([])
  useEffect(() => { setTasks(savedTasks()) }, [])
  return <section className="course-directory" id="directory" aria-label="全部课程">
    <h2>全部课程 <small>{courseGroups.length} 组 · {lessons.length} 节，含选学</small></h2>
    <div className="directory-grid">{courseGroups.map(group => {
      const state = states[group.key]
      const next = state?.visited.length ? resumeLesson(group, state) : undefined
      const extension = group.lessons.find(u => u.optional)
      const entry = group.key === 'interview-lab' ? group.lessons.find(u => u.id === 'rounds') : group.lessons[0]
      const project = group.lessons[0].renderer === 'project'
      return <section key={group.key} className="course-row" id={'group-' + group.key}>
        <details>
          <summary><span>{group.short}</span><small>{count(group, state)} {project ? '自测' : '读完'}
            {extension && (state && done(state, extension) ? ' · 选学已读完' : ' · 另有选学')}</small></summary>
          <ol>{group.lessons.map((unit, index) => <li key={unit.uid}>
            <a href={unit.path} data-lesson={unit.uid}>
              <span>{unit.optional ? '选学' : String(index + 1).padStart(2, '0')} {unit.title}</span>
              <small>{state?.review.includes(unit.id) && <Bookmark size={13} aria-label="待复习"/>}
                {unit.taskIds.some(id => tasks.includes(id)) && '关联实作有记录 '}
                {state?.tried.includes(unit.id) && '已动手 '}
                {state && done(state, unit) ? unit.renderer === 'project' ? '自测已答对' : '已读完'
                  : state?.visited.includes(unit.id) ? '已看' : ''}</small>
            </a>
          </li>)}</ol>
        </details>
        <div className="quick-course">
          {group.key === 'interview-coach' && <a href={coachOverview.path}>从抽题到补答</a>}
          {introductions[group.key] && <a href={entry?.path}>{introductions[group.key]}</a>}
          {project && <a href={group.lessons[0].path}>从头练习</a>}
          {next ? <a href={next.path}>接着学 · {next.optional ? '选学' : '第 ' + (group.lessons.indexOf(next) + 1) + ' 节'}</a>
            : extension && <a href={extension.path}>选学 · 旧回答的出处</a>}
        </div>
      </section>
    })}</div>
  </section>
}

export function TopicStudy({ lesson, children }: { lesson: LessonEntry; children: ReactNode }) {
  const group = groupFor(lesson.group)
  const progress = useCourse(group, lesson.id)
  const complete = done(progress, lesson)
  const review = progress.review.includes(lesson.id)
  const next = resumeLesson(group, progress)
  const disabled = progress.incompatible || progress.temporary
  return <>
    <div className="study-strip" data-lesson={lesson.uid}>
      <a href={'/#group-' + group.key}>{group.short} · {lesson.optional ? '选学' : count(group, progress) + ' 已读完'}</a>
      {progress.tried.includes(lesson.id) && <small>已动手</small>}
      <button aria-pressed={review} disabled={disabled} onClick={() => progress.mark('review')}>
        <Bookmark size={15}/>{review ? '已标记复习' : '标记复习'}
      </button>
      <button disabled={disabled || complete} onClick={() => progress.mark('completed')}>
        <Check size={16}/>{complete ? '已读完' : '标记已读完'}
      </button>
    </div>
    {progress.incompatible && <p>个人服务暂不支持本节进度。请更新工作台后刷新，原记录已保留。</p>}
    {progress.temporary && <p>进度无法安全写入。请保留页面，备份后核对其他标签页的改动。</p>}
    <div onChangeCapture={() => progress.mark('tried')} onClickCapture={e => {
      if (e.target instanceof Element && e.target.closest('button:not(:disabled)')) progress.mark('tried')
    }}>{children}</div>
    <LessonActions lesson={lesson}/>
    <div className="study-end">
      {disabled ? <span>本节进度尚未确认</span> : complete ? next ? <a href={next.path}>接着学 · {next.title} →</a> : <span>本组已完成</span>
        : <button className="outline" disabled={disabled} onClick={() => progress.mark('completed')}>读完本节</button>}
      <a href="/#directory">全部课程</a>
      <History recordKey={progressKey(group)}/>
    </div>
  </>
}
