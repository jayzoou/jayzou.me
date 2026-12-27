import { blindPathFor, projectPathFor } from '../../shared/ai/learningLinks'
import { learningScope, type LearningScope } from '../../shared/ai/learningScopes'
import { projectTasks } from './course'
import { relation } from './practice/links'
import bank from './practice/bank.json' with { type: 'json' }

// Resolve only the standard routes here. Personal choices are handled by the editor.
const routes = bank.map(q => {
  const { preferred } = relation(q)
  const scope = learningScope(q.contentId)
  if (!scope || !preferred || preferred.tasks.length !== 1) throw Error('练习路径不明确 ' + q.contentId)
  return { id: q.contentId, scope, action: preferred.action, lesson: preferred.lesson, path: preferred.path, task: preferred.tasks[0] }
})

export function CheckScope({ scope, path }: { scope: LearningScope; path: string }) {
  const check = scope.check
  if (!check) return null
  return <span className="scope-check">专项验证 · {check.anchor
    ? <a href={path + '#' + check.anchor}>{check.title}</a>
    : check.title}</span>
}

export function LessonPractice({ path, project = false }: { path: string; project?: boolean }) {
  return routes.filter(r => r.lesson.path === path).map(({ id, scope, task, action }) =>
    <div className="practice-scope" key={id} data-scope={id}>
      <div className="e-pair">
        <span>{scope.role} · {project ? scope.task
          : <a href={projectPathFor(task)}>{action ?? scope.task}</a>}</span>
        <a href={blindPathFor(id)}>闭卷练习 · {scope.quiz}</a>
      </div>
      <CheckScope scope={scope} path="" />
    </div>)
}

export function TaskPractice({ task, primary }: { task: string; primary?: string }) {
  const rows = routes.filter(r => r.task === task).sort((a, b) =>
    Number(blindPathFor(b.id) === primary) - Number(blindPathFor(a.id) === primary))
  if (!rows.length) {
    const project = projectTasks.find(unit => unit.id === task)
    return project && <p className="scope-note">主实作 · {project.goal} 本项按项目结果验收，未指定标准题。</p>
  }
  return <section className="task-scope" aria-label="实作考查范围">
    {rows.some(row => row.scope.check) && <p className="scope-note">
      实作通过只说明对应任务已验证。请回课完成专项验证，再独立回答对应的闭卷题。
    </p>}
    {rows.map(({ id, scope, lesson, path }) => {
      const practice = blindPathFor(id)
      const topic = !!scope.check?.anchor && path === lesson.path + '#' + scope.check.anchor
      return <div className="practice-scope" key={id} data-scope={id}>
        <span>{scope.role} · {scope.task}</span>
        <a href={topic ? lesson.path : path}>回课 · {lesson.title}</a>
        <a href={practice}>{primary === practice ? '默认闭卷' : topic ? '专题闭卷练习' : '闭卷练习'} · {scope.quiz}</a>
        <CheckScope scope={scope} path={lesson.path} />
      </div>
    })}
  </section>
}

export function AnswerScope({ id, path }: { id: string; path: string }) {
  const scope = learningScope(id)
  if (!scope) return null
  return <div className="practice-scope" data-scope={id}>
    <span>{scope.role} · {scope.task}</span>
    <span>闭卷考查 · {scope.quiz}</span>
    <CheckScope scope={scope} path={path} />
  </div>
}
