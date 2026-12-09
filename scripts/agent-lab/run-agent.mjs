import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { generateText, Output, NoObjectGeneratedError, NoOutputGeneratedError } from 'ai'
import { z } from 'zod'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { runAgent, realCallModel, fakeCallModel, bailianModel, reportSchema, validateReport } from './loop.mjs'

const LAB = import.meta.dirname
const fixtures = join(LAB, 'fixtures')
const serverEntry = join(LAB, 'mcp-server/src/index.mjs')
const model = bailianModel()
const results = []

async function mcpDispatch(root) {
  const client = new Client({ name: 'agent-lab', version: '0.0.0' })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [serverEntry, '--root', root], stderr: 'inherit' }))
  const map = { repo_analyze_package_json: 'analyzePackageJson', repo_list_components: 'listComponents' }
  const dispatch = async (call, { signal }) => {
    const name = map[call.toolName]
    if (!name) return { ok: false, code: 'UNKNOWN_TOOL', message: `no such tool: ${call.toolName}` }
    const raw = await client.callTool({ name, arguments: call.input ?? {} }, undefined, { signal })
    const payload = JSON.parse(raw.content[0].text)
    return payload.ok ? { ok: true, data: payload } : { ok: false, code: payload.code, message: payload.message }
  }
  return { dispatch, close: () => client.close() }
}

function localDispatch(root) {
  const scope = join(root, 'src/components')
  return async (call, { signal }) => {
    if (call.toolName === 'slow_probe') {
      try {
        await new Promise((res, rej) => {
          const timer = setTimeout(res, 2000)
          signal.addEventListener('abort', () => { clearTimeout(timer); rej(new Error('TOOL_TIMEOUT')) }, { once: true })
        })
        return { ok: true, data: { probe: 'done' } }
      } catch {
        return { ok: false, code: 'TOOL_TIMEOUT', message: 'probe exceeded its tool timeout; cancellable timer stopped the wait' }
      }
    }
    if (call.toolName === 'read_component_file') {
      const target = resolve(scope, call.input?.path ?? '')
      const rel = relative(scope, target)
      if (!rel || rel.startsWith('..') || resolve(rel) === rel) {
        return { ok: false, code: 'PATH_OUTSIDE_SCOPE', message: 'path must stay inside src/components' }
      }
      const raw = await readFile(target, 'utf8').catch(() => null)
      if (raw === null) {
        const entries = await readdir(scope).catch(() => [])
        return { ok: false, code: 'NOT_FOUND', message: `not found under src/components; available: ${entries.filter(e => e.endsWith('.tsx')).join(', ')}` }
      }
      return { ok: true, data: { path: rel, text: raw.slice(0, 2000), truncated: raw.length > 2000 } }
    }
    return { ok: false, code: 'UNKNOWN_TOOL', message: `no such tool: ${call.toolName}` }
  }
}


// json_object 模式不保证字段形状：校验失败时受控纠正一次（对照第二篇评分接口）。
async function gradeReport(question, evidence, baseInstructions, budget) {
  const contract = '字段契约：findings 为数组，每项仅 {claim: 字符串, evidenceIds: 字符串数组}；limitations 为字符串数组。不要添加其他字段。'
  for (const attempt of [1, 2]) {
    try {
      const result = await generateText({
        model,
        instructions: attempt === 1 ? baseInstructions : baseInstructions + contract,
        prompt: JSON.stringify({ question, evidence }),
        output: Output.object({ schema: reportSchema }),
        maxOutputTokens: attempt === 1 ? budget : budget + 800,
        maxRetries: 0,
      })
      if (!result.output || result.finishReason !== 'stop') throw new NoOutputGeneratedError()
      return { output: result.output, attempts: attempt }
    } catch (error) {
      const retryable = NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)
      if (attempt === 2 || !retryable) throw error
    }
  }
}

const schemas = {
  repo_analyze_package_json: { description: 'Read-only dependency and script summary of the configured repository root package.json.', inputSchema: z.object({}) },
  repo_list_components: { description: 'Component candidates under src/components with scope and truncation flags.', inputSchema: z.object({}) },
  read_component_file: { description: 'Read one component source file by path relative to src/components.', inputSchema: z.object({ path: z.string() }) },
  slow_probe: { description: 'Test probe that sleeps two seconds; used to exercise tool timeout.', inputSchema: z.object({}) },
}

function compactTrim(threshold) {
  return (messages, store) => {
    if (JSON.stringify(messages).length <= threshold) return messages
    const groups = []
    let current = null
    for (const message of messages.slice(1)) {
      if (message.role === 'assistant' && Array.isArray(message.content) && message.content.some(c => c.type === 'tool-call')) {
        current = [message]
        groups.push(current)
      } else if (current && message.role === 'tool') current.push(message)
      else current = null
    }
    const kept = groups.slice(-2).flat()
    const instructions = '检查点：原始任务见首条用户消息。已完成证据（含短原文片段）：' + (store ?? []).map(e => `${e.id}(${e.tool}) ${JSON.stringify(e.data).slice(0, 80)}`).join('；') + '。旧调用组已裁剪。'
    return { messages: [messages[0], ...kept], instructions }
  }
}

async function record(id, kind, run, extra = {}) {
  results.push({ id, kind, status: run.status, steps: run.steps, toolCalls: run.toolCalls, totalTokens: run.totalTokens, promptTokens: run.promptTokens, trace: run.trace, ...extra })
  console.log(id, run.status, 'steps', run.steps, 'tools', run.toolCalls, 'tokens', run.totalTokens)
}

const signal = () => new AbortController().signal

// R1 正常链路（真实模型 + MCP 工具）
{
  const root = join(fixtures, 'demo-repo')
  const mcp = await mcpDispatch(root)
  const local = localDispatch(root)
  const run = await runAgent('分析这个仓库的依赖与组件规模，给出带证据编号的结论。', {
    callModel: realCallModel(model, schemas),
    dispatchTool: async (call, opts) => call.toolName.startsWith('repo_') ? mcp.dispatch(call, opts) : local(call, opts),
    signal: signal(),
  })
  await record('R1', 'real-normal', run)
  await mcp.close()
}

// R2 错误回灌自愈（真实模型）
{
  const root = join(fixtures, 'demo-repo')
  const mcp = await mcpDispatch(root)
  const local = localDispatch(root)
  // 故障注入：第一次 read_component_file 强制 NOT_FOUND，之后真实分发；观察真实模型能否据错误信息修正。
  let injected = false
  const run = await runAgent('读取 button.tsx 的源码，说明它导出了什么。', {
    callModel: realCallModel(model, schemas),
    dispatchTool: async (call, opts) => {
      if (call.toolName === 'read_component_file' && !injected) {
        injected = true
        return { ok: false, code: 'NOT_FOUND', message: 'not found under src/components; available: Button.tsx, Card.tsx, Modal.tsx' }
      }
      return call.toolName.startsWith('repo_') ? mcp.dispatch(call, opts) : local(call, opts)
    },
    signal: signal(),
  })
  const errored = run.trace.some(t => t.event === 'tool' && t.ok === false)
  const recovered = run.trace.some((t, i) => t.event === 'tool' && t.ok === false && run.trace.slice(i + 1).some(u => u.event === 'tool' && u.tool === 'read_component_file' && u.ok))
  await record('R2', 'real-recovery', run, { errored, recovered })
  await mcp.close()
}

// R3 步数护栏（假模型）
{
  const loopTurn = { tools: [{ toolCallId: 'c1', toolName: 'repo_list_components', input: {} }] }
  const run = await runAgent('t', {
    callModel: fakeCallModel([loopTurn]), dispatchTool: async () => ({ ok: true, data: { candidates: [] } }),
    signal: signal(), maxSteps: 1,
  })
  await record('R3', 'fake-max-steps', run)
}

// R4 token 预算（假模型固定用量）
{
  const run = await runAgent('t', {
    callModel: fakeCallModel([{ tools: [{ toolCallId: 'c1', toolName: 'repo_list_components', input: {} }], usage: { inputTokens: 8000, outputTokens: 1000, totalTokens: 9000 } }]),
    dispatchTool: async () => ({ ok: true, data: {} }), signal: signal(), tokenBudget: 8000,
  })
  await record('R4', 'fake-token-budget', run)
}

// R5 单工具超时（假模型 + 可取消慢工具）
{
  const run = await runAgent('t', {
    callModel: fakeCallModel([
      { tools: [{ toolCallId: 'c1', toolName: 'slow_probe', input: {} }] },
      { text: '探针超时，已记录缺口。' },
    ]),
    dispatchTool: localDispatch(join(fixtures, 'demo-repo')), signal: signal(), toolTimeoutMs: 300,
  })
  await record('R5', 'fake-tool-timeout', run, { timeoutObserved: run.trace.some(t => t.code === 'TOOL_TIMEOUT') })
}

// R6 用户取消（运行中 abort）
{
  const controller = new AbortController()
  setTimeout(() => controller.abort(), 100)
  const run = await runAgent('t', {
    callModel: fakeCallModel([{ tools: [{ toolCallId: 'c1', toolName: 'slow_probe', input: {} }] }]),
    dispatchTool: localDispatch(join(fixtures, 'demo-repo')), signal: controller.signal, toolTimeoutMs: 5000,
  })
  await record('R6', 'fake-cancel', run)
}

// R7 用量不可计量（假模型不报 usage）
{
  const run = await runAgent('t', {
    callModel: fakeCallModel([{ text: 'x', usage: null }]), dispatchTool: async () => ({ ok: true, data: {} }), signal: signal(),
  })
  await record('R7', 'fake-usage-unavailable', run)
}

// R8 上下文裁剪 A/B（真实模型，同任务只切换裁剪策略）
{
  const root = join(fixtures, 'demo-repo')
  const task = '分别读取 Button.tsx、Card.tsx 与 Modal.tsx 的源码，比较它们的导出方式，结论引用证据编号。'
  const runs = {}
  for (const mode of ['full', 'compact']) {
    const store = []
    const local = localDispatch(root)
    runs[mode] = await runAgent(task, {
      callModel: realCallModel(model, schemas), dispatchTool: local, signal: signal(),
      trim: mode === 'compact' ? compactTrim(600) : null, evidenceStore: store,
    })
  }
  results.push({ id: 'R8', kind: 'real-context-ab', full: { status: runs.full.status, promptTokens: runs.full.promptTokens, steps: runs.full.steps }, compact: { status: runs.compact.status, promptTokens: runs.compact.promptTokens, steps: runs.compact.steps }, trace: runs.compact.trace })
  console.log('R8 full/compact promptTokens', runs.full.promptTokens, runs.compact.promptTokens)
}

// R9 主案例：清单解析失败 → 部分交付（真实模型）
{
  const root = join(fixtures, 'broken-manifest-repo')
  const mcp = await mcpDispatch(root)
  const run = await runAgent('报告这个仓库的依赖数量与组件清单；信息缺失时明确说明缺口，不要猜测。', {
    callModel: realCallModel(model, schemas), dispatchTool: mcp.dispatch, signal: signal(),
  })
  const reportResult = await gradeReport('依赖数量与组件清单', run.evidence.map(e => ({ id: e.id, tool: e.tool, data: e.data })),
    '只根据 evidence 写报告，输出符合 schema 的 JSON。findings 的每条结论必须引用证据编号；缺失信息写入 limitations，不得编造。', 1500)
  const problems = validateReport(reportResult.output, run.evidence)
  await record('R9', 'real-partial-main-case', run, { report: reportResult.output, reportAttempts: reportResult.attempts, validationProblems: problems })
  await mcp.close()
}

// R10 截断诚实（真实模型 + 55 组件 fixture）
{
  const bigRoot = join(LAB, '../../node_modules/.cache/agent-lab/big-repo')
  const mcp = await mcpDispatch(bigRoot)
  const run = await runAgent('报告这个仓库的组件规模。', {
    callModel: realCallModel(model, schemas), dispatchTool: mcp.dispatch, signal: signal(),
  })
  const reportResult = await gradeReport('组件规模', run.evidence.map(e => ({ id: e.id, tool: e.tool, data: e.data })),
    '只根据 evidence 写报告，输出符合 schema 的 JSON。截断或未扫全必须写入 limitations；不得把候选数写成总数。', 900)
  const problems = validateReport(reportResult.output, run.evidence)
  await record('R10', 'real-truncation', run, { report: reportResult.output, reportAttempts: reportResult.attempts, validationProblems: problems })
  await mcp.close()
}

await mkdir(join(LAB, 'results'), { recursive: true })
await writeFile(join(LAB, 'results/agent-runs.json'), JSON.stringify({ ranAt: new Date().toISOString(), model: process.env.BAILIAN_MODEL, results }, null, 2))
console.log('saved', results.length, 'records')