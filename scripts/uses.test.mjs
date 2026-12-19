import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildUses } from './lib/uses.mjs'

const list = `## 使用状态
| 状态 | 说明 |
|---|---|
| 🟢 常用 | 每天 |

## AI
| 工具 | 用途 | 状态 |
|---|---|---|
| [编辑器](https://example.org/) | 编辑 **代码** | 🟢 常用 |

## 开发环境
### 当前编辑器配置
| 项目 | 配置 |
|---|---|
| 主题 | 深色 |

### 开发工具
| 工具 | 用途 |
|---|---|
| [uv](https://github.com/astral-sh/uv) | 管理包 |

## 开源项目
### [uv](https://github.com/astral-sh/uv)

管理虚拟环境。

[GitHub](https://github.com/astral-sh/uv) · [文档](https://docs.astral.sh/uv/)

## 日常使用
| 工具 | 用途 |
|---|---|
| Terminal | 终端 |`

const files = {
  'ai/codex/AGENTS.md': '> **尊重事实**\n\n不公开其他段落',
  'configs/vscode/settings.json': JSON.stringify({
    'workbench.colorTheme': 'Dark', 'workbench.iconTheme': 'vs-seti', 'editor.fontFamily': 'Menlo, monospace',
    'editor.fontSize': 12, 'editor.fontLigatures': false, 'local.setting': '不公开',
  }),
  'configs/vscode/extensions.json': '{"recommendations":["a.b","c.d"]}',
}

function parse(markdown, overrides = {}) {
  const fixture = { ...files, 'uses/README.md': markdown, ...overrides }
  return buildUses(path => fixture[path])
}

test('uses merges cross-listed tools, excludes auxiliary tables and limits configuration fields', async () => {
  const result = await parse(list)
  assert.equal(result.tools.length, 3)
  assert.deepEqual(result.groups.map(item => item.ids), [['编辑器'], ['uv'], ['uv'], ['terminal']])
  const [editor, uv, terminal] = result.tools
  assert.equal(editor.status, '常用')
  assert.equal(editor.summary, '编辑 代码')
  assert.equal(uv.status, null)
  assert.deepEqual(uv.notes, ['管理虚拟环境。'])
  assert.deepEqual(uv.links.map(item => item.label), ['GitHub', '文档'])
  assert.deepEqual(terminal.links, [])
  assert.equal(result.editor.extensions, 2)
  assert.equal(result.editor.font, 'Menlo')
  assert.equal(result.principle, '尊重事实')
  assert.doesNotMatch(JSON.stringify(result), /不公开/)
})

test('uses rejects incompatible tables, unsafe URLs, missing sections and broken configuration', async () => {
  for (const [from, to] of [
    ['🟢 常用 |\n', '待定 |\n'], ['## AI', '## 其他'], ['## 开源项目', '## AI'],
    ['https://example.org/', 'javascript:alert(1)'], ['工具 | 用途', '工具 | 场景'],
    ['|---|---|---|', '|---|损坏|---|'],
    ['| Terminal | 终端 |', ''], ['| 管理包 |', '| 管理包 |\n| uv | 重复 |'],
  ]) {
    await assert.rejects(parse(list.replace(from, to)), from)
  }
  await assert.rejects(parse(list, { 'ai/codex/AGENTS.md': '' }), /缺少工作原则/)
  await assert.rejects(parse(list, { 'configs/vscode/settings.json': '{}' }))
  await assert.rejects(parse(list, { 'configs/vscode/extensions.json': '{' }))
})
