import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { compile } from '../src/component/posts/react-for-vue/play/compile.ts'
import { exercise, tasks } from '../src/component/posts/react-for-vue/play/tasks.ts'
import { readProgress } from '../src/component/posts/react-for-vue/play/progress.ts'

test('malformed progress does not erase a valid draft or supply an unknown exercise', () => {
  for (const raw of [null, 'not json', '{"items":null}', '[]']) {
    assert.deepEqual(readProgress(raw), { items: {} })
  }
  const progress = readProgress(JSON.stringify({
    last: '__proto__', chapter: 99,
    items: {
      count: { code: '', cursor: 1, done: 'yes' }, draft: { code: 7, manual: 'false' },
      rooms: { code: 'x'.repeat(20_001), done: true },
      agent: { code: '// 未完成', cursor: 3, manual: true }, fake: { code: 'discard' },
    },
  }))
  assert.deepEqual(progress, { items: {
    count: { code: '' }, draft: {}, rooms: { done: true },
    agent: { code: '// 未完成', cursor: 3, manual: true },
  } })
})

test('both levels offer complete, distinct starter and reference components that typecheck in a React app', () => {
  const files = new Map()
  for (const topic of Object.keys(tasks)) {
    for (const deep of [false, true]) {
      const { source, solution, before } = exercise(topic, deep)
      assert.ok(source.includes(before), topic)
      assert.notEqual(source, solution, topic)
      for (const [kind, input] of Object.entries({ source, solution })) {
        const name = resolve('src', topic + '-' + deep + '-' + kind + '.tsx')
        const result = compile(input)
        assert.ok('js' in result, name)
        files.set(name, input)
      }
    }
  }
  const options = {
    noEmit: true, strict: true, skipLibCheck: true, noUnusedLocals: true, noUnusedParameters: true,
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX,
  }
  const host = ts.createCompilerHost(options)
  const read = host.readFile
  host.readFile = path => files.get(path) ?? read(path)
  const program = ts.createProgram([...files.keys()], options, host)
  const errors = ts.getPreEmitDiagnostics(program)
  assert.equal(errors.length, 0, ts.formatDiagnostics(errors, host))
})

test('incomplete JSX points back to the editable line and oversized drafts have a clear error', () => {
  const result = compile('function App() {\n  return <div>文字</b>\n}')
  assert.equal(result.line, 2)
  assert.match(result.error, /<\/div>/)
  assert.match(compile('x'.repeat(20001)).error, /20,000/)
  assert.match(compile('  ').error, /App/)
})
