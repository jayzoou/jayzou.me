import ts from 'typescript'

export type Compilation = { js: string } | { error: string; line?: number }

function prepare(context: ts.TransformationContext) {
  const f = context.factory
  const check = f.createExpressionStatement(f.createCallExpression(f.createIdentifier('__checkLoop'), undefined, []))
  const visit = (node: ts.Node): ts.Node => ts.visitEachChild(node, child => {
    const next = visit(child)
    if (ts.isIterationStatement(node, false) && child === node.statement && ts.isStatement(next)) {
      return f.createBlock([check, next])
    }
    return next
  }, context)
  return (file: ts.SourceFile) => ts.visitEachChild(file, visit, context)
}

export function compile(source: string): Compilation {
  if (!source.trim()) return { error: '先写一个 App 组件，或点「重置」恢复练习。' }
  if (source.length > 20000) return { error: '练习最多支持 20,000 个字符，请缩短代码。' }
  const result = ts.transpileModule(source, {
    fileName: 'App.tsx',
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.React,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
    transformers: { before: [prepare] },
  })
  const problem = result.diagnostics?.find(item => item.category === ts.DiagnosticCategory.Error)
  if (problem) {
    const line = problem.file?.getLineAndCharacterOfPosition(problem.start ?? 0).line
    const message = ts.flattenDiagnosticMessageText(problem.messageText, ' ')
      .replace(/^Expected corresponding JSX closing tag for '([^']+)'\.$/, '结束标签应为 </$1>。')
      .replace(/^JSX element '([^']+)' has no corresponding closing tag\.$/, '请补上结束标签 </$1>。')
      .replace(/^'([^']+)' expected\.$/, '这里需要 $1。')
      .replace(/^Expression expected\.$/, '这里需要一个表达式，检查等号或箭头后面的内容。')
      .replace(/^Unterminated string literal\.$/, '字符串末尾缺少引号。')
    return {
      error: message,
      line: line === undefined ? undefined : line + 1,
    }
  }
  return { js: result.outputText }
}
