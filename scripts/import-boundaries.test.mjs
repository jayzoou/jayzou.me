import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'

const eslint = new ESLint({ cwd: fileURLToPath(new URL('../', import.meta.url)) })

test('site boundaries allow local imports and shared experiments', async () => {
  for (const [filePath, code] of [
    ['learn/tests/lesson.ts', "import '../src/course'"],
    ['learn/src/page.ts', "import '../../shared/brand/favicon.svg?url'"],
    ['src/component/Lab.tsx', "export { ScenarioSwitch } from '../../shared/experiments/LabControls'"],
    ['shared/experiments/Lab.tsx', "import '../ai/ragLab'"],
  ]) {
    const [result] = await eslint.lintText(code, { filePath })
    assert.deepEqual(result.messages, [], filePath)
  }
})

test('site boundaries reject cross-site imports and shared code tied to an app', async () => {
  for (const [filePath, code] of [
    ['learn/src/page.ts', "import '../../src/styles/tokens.css'"],
    ['learn/src/nested/lab.ts', "export * from '../../../src/component/posts/ai/rag/Experiment'"],
    ['src/App.tsx', "import('../learn/src/App')"],
    ['server/src/main.ts', "import 'jayzou-learn/src/course'"],
    ['shared/ai/sample.ts', "import '../../learn/src/course'"],
    ['shared/experiments/Lab.tsx', "export { Lab } from '../../src/component/Lab'"],
  ]) {
    const [result] = await eslint.lintText(code, { filePath })
    assert.deepEqual(result.messages.map(message => message.ruleId), ['project/import-boundaries'], filePath)
  }
})
