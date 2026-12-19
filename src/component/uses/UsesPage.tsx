import {
  ArrowUpRight, Blocks, BookMarked, BookOpen, Box, ChevronRight, ChevronsRight, CircleDot,
  CirclePlay, CodeXml, Cpu, Database, FileCode2, FilePenLine, FlaskConical, GitBranch, Globe,
  Hexagon, MessageCircle, MessagesSquare, Music, NotebookPen, Package, PackageOpen,
  PackagePlus, SlidersHorizontal, SquareTerminal, Terminal, type LucideIcon,
} from 'lucide-react'
import { Fragment, useEffect, useRef, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toolPath } from '../../content/toolRelations'
import ToolLinks from './ToolLinks'
import ToolShare from './ToolShare'
import data from '../../content/uses.generated.json'
import { useHydrated } from '../../lib/useHydrated'
import styles from './Uses.module.css'

type Tool = typeof data.tools[number]
const repository = 'https://github.com/jayzoou/setup'
const files = `${repository}/blob/${data.commit}/`
const icons = new Map<string, LucideIcon>([
  ['chatgpt', MessagesSquare], ['codex', SquareTerminal], ['deepseek-harness', Blocks],
  ['visual-studio-code', CodeXml], ['vs-code-insiders', FlaskConical], ['terminal', Terminal],
  ['zsh', ChevronsRight], ['vim', FilePenLine], ['git', GitBranch], ['homebrew', Package],
  ['node-js', Hexagon], ['npm', PackageOpen], ['python', FileCode2], ['pip', PackagePlus],
  ['conda', CircleDot], ['uv', Box], ['postgresql', Database], ['ollama', Cpu],
  ['cc-switch', SlidersHorizontal], ['google-chrome', Globe], ['微信', MessageCircle],
  ['notability', NotebookPen], ['微信读书', BookOpen], ['网易云音乐', Music], ['elmedia-video-player', CirclePlay],
])
const tools = new Map(data.tools.map(tool => [tool.id, tool]))
const groups = data.groups.map(group => ({
  ...group,
  entries: group.ids.map(id => {
    const tool = tools.get(id)
    if (!tool) throw Error('在用清单缺少工具：' + id)
    return tool
  }),
}))

function initialTool(group: typeof groups[number]) {
  return group.ids.find(id => id === 'codex' || id === 'visual-studio-code') ?? group.ids[0]
}

function External({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">
    {children}<ArrowUpRight size={15} aria-hidden />
  </a>
}

function description(tool: Tool) {
  if (tool.id === 'codex') return '什么时候该质疑我的判断，什么时候可以直接动手？我把这些取舍写进了全局工作约定。'
  if (tool.id === 'visual-studio-code') return '我的编辑器外观基本沿用 VS Code 和 macOS 的内置配置。'
  return tool.summary
}

function Detail({ tool }: { tool: Tool }) {
  const { editor } = data
  const codex = tool.id === 'codex'
  const vscode = tool.id === 'visual-studio-code'
  return <>
    {codex && <div className={styles.file}>
      <div><FileCode2 size={16} aria-hidden />AGENTS.md</div>
      <blockquote><strong>全局工作约定</strong>{data.principle}</blockquote>
    </div>}
    {vscode && <div className={styles.file}>
      <div><FileCode2 size={16} aria-hidden />settings.json</div>
      <p><strong>{editor.theme} · {editor.icons === 'vs-seti' ? 'Seti' : editor.icons}</strong>
        {editor.font} · {editor.size}px · {editor.ligatures ? '开启' : '关闭'}字体连字
      </p>
    </div>}
    {tool.notes.map((note, index) => <p key={index}>{note}</p>)}
    <div className={styles.links}>
      {codex && <>
        <External href={files + 'ai/codex/AGENTS.md'}>完整约定</External>
        <External href={files + 'ai/codex/README.md'}>设计思考</External>
      </>}
      {vscode && <>
        <External href={files + 'configs/vscode/settings.json'}>编辑器设置</External>
        <External href={files + 'configs/vscode/extensions.json'}>推荐扩展 ({editor.extensions})</External>
      </>}
      {tool.links.map(link => <External key={link.href} href={link.href}>{link.label}</External>)}
      {!tool.links.length && <External href={files + 'uses/README.md'}>查看在用清单</External>}
    </div>
    <ToolLinks id={tool.id} />
  </>
}

function StaticList() {
  return groups.map(group => <section className={styles.fallback} key={group.id}>
    <h2>{group.name}</h2>
    {group.entries.map(tool => <details key={tool.id}>
      <summary>{tool.name} · {tool.summary}{tool.status && ` · ${tool.status}`}</summary>
      <Detail tool={tool} />
    </details>)}
  </section>)
}

function Inventory() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const requested = params.get('tool')
  const selectedTool = requested && tools.get(requested)
  const matches = selectedTool ? groups.filter(item => item.ids.includes(selectedTool.id)) : []
  const group = matches.find(item => item.id === params.get('category')) ?? matches[0] ?? groups[0]
  const selected = selectedTool ? selectedTool.id : initialTool(group)
  const activeRow = useRef<HTMLButtonElement>(null)
  const detail = useRef<HTMLElement>(null)

  function pathFor(id: string, target = group) {
    const first = groups.find(item => item.ids.includes(id))
    return toolPath(id, target === first ? undefined : target.id)
  }

  function reveal() {
    const row = activeRow.current
    const panel = detail.current
    if (!row || !panel) return
    const bounds = row.getBoundingClientRect()
    const info = panel.getBoundingClientRect()
    if (info.left >= bounds.right) {
      row.scrollIntoView({ block: 'nearest' })
    } else if (bounds.top < 0 || info.bottom > window.innerHeight) {
      row.scrollIntoView({ block: 'start' })
    }
  }

  // Direct links can point below the fold. Keep the heading and keyboard focus intact.
  useEffect(() => {
    if (requested && requested === selected) reveal()
  }, [requested, selected, group])

  function select(id: string, target = group) {
    if (id === selected && target === group) reveal()
    void navigate(pathFor(id, target), { replace: true, preventScrollReset: true })
  }

  return <>
    <div className={styles.categories} role="group" aria-label="工具分类">
      {groups.map(item => <button key={item.id} type="button" aria-pressed={item === group}
        onClick={() => { if (item !== group) select(initialTool(item), item) }}>
        {item.name}<small>{item.ids.length}</small>
      </button>)}
    </div>
    {requested !== null && !selectedTool && <p className={styles.meta} role="status">没有找到分享的工具，已显示默认清单。</p>}
    <div className={styles.grid} data-group={group.id} role="group" aria-label="工具列表"
      style={{ gridTemplateRows: `repeat(${group.ids.length}, max-content) auto` }}>
      {group.entries.map(tool => {
        const Icon = icons.get(tool.id) ?? Package
        const active = selected === tool.id
        return <Fragment key={tool.id}>
          <button ref={active ? activeRow : undefined} className={styles.row} type="button"
            aria-pressed={active} aria-controls="tool-detail" onClick={() => select(tool.id)}>
            <Icon className={styles.icon} size={22} strokeWidth={1.7} aria-hidden />
            <span className={styles.copy}>
              <span className={styles.name}>{tool.name}
                {tool.status && <span className={styles.status} data-status={tool.status}>{tool.status}</span>}
              </span>
              <span className={styles.summary}>{tool.summary}</span>
            </span>
            <ChevronRight size={17} className={styles.chevron} aria-hidden />
          </button>
          {active && <section ref={detail} className={styles.detail} id="tool-detail" aria-labelledby="tool-title" aria-live="polite">
            <div className={styles.detailHeading}>
              <h2 id="tool-title">{tool.name}</h2>
              <ToolShare name={tool.name} path={pathFor(tool.id)} />
            </div>
            <p>{description(tool)}</p>
            <Detail tool={tool} />
          </section>}
        </Fragment>
      })}
    </div>
  </>
}

export default function UsesPage() {
  const hydrated = useHydrated()
  return <section className={styles.page} aria-labelledby="uses-title">
    <header className={styles.heading}>
      <h1 id="uses-title">在用</h1>
      <External href={repository}><BookMarked size={16} aria-hidden />jayzoou/setup</External>
    </header>
    <p className={styles.meta}>{data.tools.length} 项工具 · 更新于 <time dateTime={data.updated}>{data.updated.replace(/-/g, '.')}</time></p>
    {hydrated ? <Inventory /> : <StaticList />}
  </section>
}
