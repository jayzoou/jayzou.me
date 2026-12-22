import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const repoPath = file => relative(root, file).split(sep).join('/')
const reusable = /^shared\/(ai|brand|experiments)\//

// Resolve from the importing file so learn/tests → learn/src stays legal.
export const importBoundaries = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const from = repoPath(context.filename)
    const inLearn = from.startsWith('learn/')
    function check({ source }) {
      const specifier = source?.value
      if (typeof specifier !== 'string') return
      let to
      if (/^jayzou-learn(\/|$)/.test(specifier)) to = 'learn/'
      else if (specifier.startsWith('.') || isAbsolute(specifier)) {
        to = repoPath(resolve(dirname(context.filename), specifier.split('?')[0]))
      } else return

      if (inLearn ? !to.startsWith('learn/') && !reusable.test(to) : to.startsWith('learn/')) {
        context.report({ node: source, message: '博客与学习站不能相互导入。请将共用部分提取到 shared 下的 ai、brand 或 experiments。' })
      } else if (reusable.test(from) && !to.startsWith('shared/')) {
        context.report({ node: source, message: '共享模块不能依赖站点实现。请通过参数传入站点相关内容。' })
      }
    }
    return { ImportDeclaration: check, ExportNamedDeclaration: check, ExportAllDeclaration: check, ImportExpression: check }
  },
}
