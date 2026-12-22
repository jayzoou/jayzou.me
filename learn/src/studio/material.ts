import {exercises} from './foundationTasks'
import {rankTask} from './rankTask'
import { task } from './ragTask'
import { allUnits, projectFor } from '../course'
import { project } from '../project'
import { steps } from '../steps'
import { guideProject, starter } from '../guideProject'
import { guideSteps } from '../guideSteps'

export const lessons = allUnits.filter((u) => u.id !== 'challenge')
export function isOriginalStreamStarter(source: string) {
  return source === project('stream', false).source
}
export function lesson(id: string) {
  const exercise=exercises.find(t=>t.slug===id)
  if(exercise) return exercise
  if (id === rankTask.slug) return rankTask
  if (id === task.slug) return task
  const u = lessons.find((x) => x.id === id) ?? lessons[0]
  const heading = projectFor(u.id).title + ' · ' + u.title
  if ('version' in u) {
    const info = guideSteps[u.id]
    return {
      heading,
      slug: 'guide-v' + u.version,
      goal: info.task,
      steps:
        u.version === 1
          ? ['在起始页面的输入框下添加「导入指南」按钮，再按下方步骤实现点击后的行为。', ...info.steps.slice(1)]
          : info.steps,
      document: [heading, info.intro, info.principle, ...info.steps, info.task].join('\n\n'),
      start: u.version === 1 ? starter : guideProject(u.version, true).source,
      solution: guideProject(u.version).source,
    }
  }
  const info = steps[u.id]
  return {
    heading,
    slug: 'chat-' + u.id,
    goal: info.goal,
    steps: info.instructions,
    document: [heading, info.intro, info.principle, ...info.instructions, info.goal].join('\n\n'),
    start: project(u.id, false, undefined, u.id === 'stream').source,
    solution: project(u.id, true).source,
  }
}

export function samples(text: string) {
  const blocks = Array.from(text.matchAll(/^\s*(?:```|~~~)([\w-]*)[^\n]*\n([\s\S]*?)^\s*(?:```|~~~)\s*$/gm), (m) => ({
    language: m[1].toLowerCase(),
    code: m[2],
  }))
  if (!blocks.length && /^\s*(?:<!doctype|<[a-z][\w-]*[\s/>])/i.test(text))
    blocks.push({ language: 'html', code: text })
  return blocks
}
// CLI snippets are often tagged "js" in a study plan. Keep them out of a classic browser script.
export function isNodeCode(code: string) {
  return /(?:\b(?:from|import)\s*['"](?:node:|(?:fs|readline|path|http|os|child_process)(?:\/promises)?['"])|\b(?:import|require)\s*\(\s*['"]node:|\bprocess\.(?:env|argv|stdin|stdout)\b|\brequire\s*\(\s*['"](?:fs|readline|path|http|os|child_process)['"])/.test(
    code,
  )
}
export function isNodeBlock(block: ReturnType<typeof samples>[number]) {
  return (
    ['node', 'nodejs', 'cjs'].includes(block.language) ||
    (['js', 'javascript', 'ts', 'typescript', 'mjs'].includes(block.language) && isNodeCode(block.code))
  )
}
export function compose(blocks: ReturnType<typeof samples>) {
  return blocks
    .map(({ language, code }) => {
      if (isNodeBlock({ language, code })) return ''
      if (language === 'js' || language === 'javascript') return '<script>\n' + code + '\n</script>'
      if (language === 'css') return '<style>\n' + code + '\n</style>'
      if (language === 'html' || language === 'htm') return code
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

// Each preview gets a fresh opaque origin. No network, inherited permissions or project access.
export function preview(source: string) {
  const head = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'; object-src 'none'">
  <meta name="referrer" content="no-referrer"><style>body{color-scheme:light}body:not(:has(main)){font:16px/1.6 system-ui}</style>
  <script>
  addEventListener('error',event=>parent.postMessage({studioError:String(event.message).slice(0,240)},'*'))
  addEventListener('unhandledrejection',event=>parent.postMessage({studioError:String(event.reason).slice(0,240)},'*'))
  addEventListener('load',()=>parent.postMessage({studioReady:true,empty:!document.body.innerText.trim()&&!document.querySelector('input,canvas,svg,img')},'*'))
  </script>`
  return '<!doctype html>' + head + source.replace(/^\s*<!doctype[^>]+>/i, '')
}
