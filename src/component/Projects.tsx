import { ArrowRight, ArrowUpRight, Check, ChevronDown, FileCode2, ListChecks, MessageSquareMore, MessagesSquare, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { crossAnchors, crossFacts, crossScores } from '../../shared/ai/crossReferenceStudy'
import { getArticle } from '../content/catalog'
import { earlyProjects, projectProfiles, workflow, type Project } from '../content/projects'
import { featuredProjects, projectGroups } from '../content/projectGroups'
import { CoachCase, MigrationCase, ReplyCase, WorkflowCase } from './ProjectCases'
import webProbeScreenshot from '../../pages/projects/assets/webprobe-release-center.webp'
import { currentSection, observePagePosition } from '../lib/observePagePosition'
import { useHydrated } from '../lib/useHydrated'
import MediaPreview from './MediaPreview'
import Button from './ui/Button'
import RelatedTools from './uses/RelatedTools'
import styles from './Projects.module.css'

function WebProbeScreenshot() {
  const [trigger, setTrigger] = useState<HTMLButtonElement>()

  return <figure className={styles.capture}>
    <button type="button" className={`article-image ${styles.screenshotTrigger}`} aria-label="放大 WebProbe 截图"
      aria-haspopup="dialog" onClick={event => setTrigger(event.currentTarget)}>
      <img className={styles.screenshot} src={webProbeScreenshot}
        alt="WebProbe 发布中心，展示示例文档站的版本记录与质量策略" width={1120} height={766} />
      <span className="article-image-zoom" aria-hidden="true">放大</span>
    </button>
    <figcaption>发布中心 <span>本地 4.0 版 · 示例数据</span></figcaption>
    {trigger && <MediaPreview src={webProbeScreenshot} label="WebProbe 发布中心截图" trigger={trigger}
      fitToScreen onClose={() => setTrigger(undefined)} />}
  </figure>
}

function SentenceExample() {
  const ready = useHydrated()
  const [accepted, setAccepted] = useState(false)
  return <div className={styles.example} role="group" aria-label="句间批注示例">
    <div>
      <span className={styles.note}>固定示例 · 第三人称单数</span>
      <div className={styles.sentence} lang="en" aria-live="polite" aria-atomic="true">
        She {!accepted && <><del>write</del> </>}<ins>writes</ins> daily.
      </div>
    </div>
    <Button disabled={!ready} onClick={() => setAccepted(value => !value)}>
      {accepted ? <Undo2 size={16} aria-hidden /> : <Check size={16} aria-hidden />}
      {accepted ? '撤销修改' : '接受修改'}
    </Button>
  </div>
}

function ProjectLinks({ links, titleId, origin }: {
  links: Project['links']; titleId?: string; origin?: { fromProject: string; projectVisit: string }
}) {
  return <ul className={styles.links}>
    {links.map(link => <li key={link.href}>
      {link.href.startsWith('/')
        ? <Link to={link.href} state={origin && getArticle(link.href.split('#')[0]) ? origin : undefined}
            className={link.primary ? styles.primary : undefined} aria-describedby={titleId}>
            {link.label}<ArrowRight size={15} aria-hidden />
          </Link>
        : <a id={link.id} className={link.primary ? styles.primary : undefined}
            href={link.href} target="_blank" rel="noopener noreferrer" aria-describedby={titleId}>
            {link.label}<ArrowUpRight size={15} aria-hidden />
          </a>}
    </li>)}
  </ul>
}

function ProjectNavigation({ targetId }: { targetId: string }) {
  const nav = useRef<HTMLElement>(null)
  const previousTarget = useRef(targetId)
  const [active, setActive] = useState<string>()

  useEffect(() => {
    const bar = nav.current
    const directory = bar?.parentElement
    if (!bar || !directory) return
    const groups = projectGroups.map(group => document.getElementById(group.id)).filter(element => element !== null)
    let toolbarHeight = 0
    const target = targetId ? document.getElementById(targetId) : null
    const targetGroup = target && groups.find(group => group.contains(target))
    // A native fragment jump can run before the previous case collapses.
    // Leave restored scroll positions alone when returning from another page.
    const changed = previousTarget.current !== targetId
    previousTarget.current = targetId
    const align = changed && target && directory.contains(target) ? requestAnimationFrame(() => {
      const { top } = target.getBoundingClientRect()
      if (top < (targetGroup ? toolbarHeight : 0) - 1 || top >= window.innerHeight) target.scrollIntoView()
    }) : 0
    const stop = observePagePosition(directory, bar, () => {
      toolbarHeight = bar.offsetHeight
      directory.style.setProperty('--category-height', toolbarHeight + 'px')
    }, ({ height, atEnd }) => {
      const line = Math.min(toolbarHeight + 120, height / 2)
      // Several anchors can share the last scroll position. Respect the requested
      // group or project until it scrolls behind the sticky bar.
      const pinned = atEnd && targetGroup && target && target.getBoundingClientRect().top >= toolbarHeight - 1
      setActive(pinned ? targetGroup.id : currentSection(groups, line, atEnd)?.id)
    })
    return () => {
      cancelAnimationFrame(align)
      stop()
      directory.style.removeProperty('--category-height')
    }
  }, [targetId])

  return <nav ref={nav} aria-label="项目分类" className={styles.categoryNav}>
    <ul>
      {projectGroups.map(group => <li key={group.id}>
        <a href={`#${group.id}`} aria-label={group.title} aria-current={active === group.id ? 'location' : undefined}>
          <span>{group.title}</span><span className={styles.shortTitle}>{group.shortTitle}</span>
        </a>
      </li>)}
    </ul>
  </nav>
}

function ProjectList({ projects, targetId }: { projects: readonly Project[]; targetId: string }) {
  return <ul className={styles.projectList}>
    {projects.map(project => {
      if (project.id === workflow.id) return <li key={project.id} className={styles.engineeringCase}>
        <ProjectCase project={workflow} targetId={targetId} />
      </li>
      const entryId = `project-${project.id}`
      const titleId = `${entryId}-title`

      return <li key={project.id}>
        <article id={entryId} data-target={targetId === entryId || undefined} tabIndex={-1} aria-labelledby={titleId} className={styles.project}>
          <div>
            <h3 id={titleId}>{project.title}</h3>
            <p>{project.description}</p>
            <RelatedTools kind="project" id={project.id} />
          </div>
          <div className={styles.destinations}>
            <ProjectLinks links={project.links} titleId={titleId} />
            {project.id === 'webprobe' && <WebProbeScreenshot />}
            {project.id === 'sentence-workbench' && <details className={styles.extra} open={targetId === entryId}>
              <summary>体验批注</summary>
              <SentenceExample />
            </details>}
            {project.packages && <details className={styles.extra}>
              <summary>相关 npm 包</summary>
              <ProjectLinks links={project.packages} titleId={titleId} />
            </details>}
          </div>
        </article>
      </li>
    })}
  </ul>
}

function CrossReferenceStudy({ target }: { target: string }) {
  const [head, ...scores] = crossScores
  return <section className={styles.study} aria-label="阿橘补查实验" data-knowledge-exclude>
    <h3>找到了更多依据，为什么补查还默认关闭？</h3>
    <p>从固定分解到沿引用补查，多答全了 4 题。让模型决定要不要查，与每次都查的结果相同。</p>
    <table aria-label="本机三种方法答全题数">
      <thead><tr>{head.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{scores.map(([group, ...values]) => <tr key={group}>
        <th scope="row">{group}</th>{values.map((value, i) => <td key={i}>{value}</td>)}
      </tr>)}</tbody>
    </table>
    <dl>
      {Object.values(crossFacts).map(({ anchor, label, quote }) =>
        <div key={anchor} id={anchor} tabIndex={-1} data-target={target === anchor || undefined}>
          <dt>{label}</dt>
          <dd>{quote}</dd>
        </div>)}
    </dl>
    <Link to="/ask/" state={{ askCrossReference: true }}>问阿橘，模型判断和始终查找有什么区别？ →</Link>
  </section>
}

const showcases = {
  'interview-coach': { Icon: MessageSquareMore, Case: CoachCase },
  jayzou: { Icon: MessagesSquare, Case: ReplyCase },
  'ai-frontend-workflow': { Icon: ListChecks, Case: WorkflowCase },
  sidepages: { Icon: FileCode2, Case: MigrationCase },
}

function ProjectCase({ project, targetId }: {
  project: typeof featuredProjects[number] | typeof workflow
  targetId: string
}) {
  const { key, state, search } = useLocation()
  const projectVisit = typeof state?.projectVisit === 'string' ? state.projectVisit : key
  const navigate = useNavigate()
  const Heading = project.id === workflow.id ? 'h3' : 'h2'
  const entryId = `project-${project.id}`
  const titleId = `${entryId}-title`
  const { Icon, Case } = showcases[project.id]
  const origin = { fromProject: project.id, projectVisit }
  const visit = projectVisit + ':' + project.id
  const study = project.id === 'jayzou'
  const active = targetId === entryId || (study && crossAnchors.includes(targetId)) || project.more.some(link => 'id' in link && link.id === targetId)

  return <article id={entryId} tabIndex={-1} aria-labelledby={titleId} className={styles.featureCard}>
    <div className={styles.featureHead}>
      <Heading id={titleId}><Icon className={styles.symbol} aria-hidden />{project.title}</Heading>
      <ProjectLinks links={project.links} titleId={titleId} origin={origin} />
    </div>
    {'scenario' in project && <p className={styles.scenario}>{project.scenario}</p>}
    <details className={styles.story} open={active}>
      <summary onClick={event => {
        // Keep the expanded case in the current history entry. Without JS, details works on its own.
        event.preventDefault()
        void navigate({ search, hash: active ? '' : '#' + entryId }, {
          state: { projectVisit }, replace: true, preventScrollReset: true,
        })
      }}>
        {project.description}
        <span>{project.action}<ChevronDown size={15} aria-hidden /></span>
      </summary>
      <div className={styles.evidence}><Case key={visit} visit={visit} origin={origin} /></div>
      <div className={styles.resources}>
        <ProjectLinks links={project.more} titleId={titleId} origin={origin} />
        <RelatedTools kind="project" id={project.id} />
      </div>
      {study && <CrossReferenceStudy target={targetId} />}
    </details>
  </article>
}

export default function Projects() {
  // Client-side navigation changes the hash without updating CSS :target.
  const { hash } = useLocation()
  const targetId = useHydrated() ? hash.slice(1) : ''
  return <div className={'directory-page ' + styles.page}>
    <header className="directory-heading">
      <h1>项目</h1>
      <p>AI 应用与前端工程</p>
    </header>

    <section aria-label="精选项目" className={styles.featured}>
      <ul className={styles.featureGrid}>
        {featuredProjects.map(project => <li key={project.id}>
          <ProjectCase project={project} targetId={targetId} />
        </li>)}
      </ul>
    </section>

    <ProjectNavigation targetId={targetId} />

    {projectGroups.map(group => <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} tabIndex={-1} className={styles.group}>
      <h2 id={`${group.id}-title`} className={styles.sectionTitle}>{group.title}<span aria-hidden>{group.projects.length} 项</span></h2>
      <ProjectList projects={group.projects} targetId={targetId} />
    </section>)}

    <details className={styles.archive}>
      <summary>早期项目与实验 <span>{earlyProjects.length} 项</span></summary>
      <ProjectList projects={earlyProjects} targetId={targetId} />
    </details>

    <nav aria-label="开源账号" className={styles.profiles}>
      <ProjectLinks links={projectProfiles} />
    </nav>
  </div>
}
