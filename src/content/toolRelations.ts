export interface ToolRelation {
  skill?: string
  project?: string
  article?: string
}

// Store only references. Display names and publication state belong to the original catalogs.
const agent = '/posts/ai/agent-loop-guardrails-mcp'
const rag = '/posts/ai/rag-knowledge-base'
export const toolRelations: Readonly<Partial<Record<string, ToolRelation>>> = {
  chatgpt: { skill: 'ai-apps' },
  codex: { skill: 'ai-collaboration', project: 'ai-frontend-workflow', article: '/posts/ai/codex-independent-judgment' },
  'deepseek-harness': { skill: 'ai-apps', article: agent },
  'visual-studio-code': { skill: 'javascript', project: 'sidepages' },
  'node-js': { skill: 'node', project: 'sidepages', article: '/posts/ai/llm-sse-streaming-chat' },
  npm: { skill: 'node', project: 'sidepages' },
  postgresql: { skill: 'rag', article: rag },
  ollama: { skill: 'rag', article: rag },
  'cc-switch': { skill: 'agent-mcp' },
  'google-chrome': { skill: 'browser', project: 'webprobe', article: '/posts/frontend/rendering' },
}

export function toolPath(id: string, category?: string) {
  const params = new URLSearchParams({ tool: id })
  if (category) params.set('category', category)
  return '/uses/?' + params.toString()
}
