import { Activity, ArrowRight, ArrowUpRight, Check, FileCode2, Gauge, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { assetBenchmark, earlyProjects, featuredProjects, projectGroups, projectProfiles, siteMigration, type Project } from '../content/projects'
import webProbeScreenshot from '../../pages/projects/assets/webprobe-release-center.webp'
import { currentSection, observePagePosition } from '../lib/observePagePosition'
import { useHydrated } from '../lib/useHydrated'
import MediaPreview from './MediaPreview'
import Button from './ui/Button'
import RelatedTools, { FeaturedDescription } from './uses/RelatedTools'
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
    <figcaption>发布中心 · 本地 4.0 版 · 示例数据</figcaption>
    {trigger && <MediaPreview src={webProbeScreenshot} label="WebProbe 发布中心截图" trigger={trigger}
      fitToScreen onClose={() => setTrigger(undefined)} />}
  </figure>
}

function SentenceExample() {
  const ready = useHydrated()
  const [accepted, setAccepted] = useState(false)
  return <div className={styles.example} role="group" aria-label="句间批注示例">
    <div>
      <span className={styles.note}>第三人称单数</span>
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

function AssetExample() {
  return <a className={styles.report} href={assetBenchmark.href} target="_blank" rel="noopener noreferrer">
    <span className={styles.note}>{assetBenchmark.label} <ArrowUpRight size={15} aria-hidden /></span>
    <span className={styles.result}><span className={styles.detail}>10 页新增 </span>27 条预加载提示</span>
    <span className={styles.detail}>模拟手机上，《简明 JavaScript》的 React 接管提前约 50 ms。</span>
  </a>
}

function MigrationExample() {
  return <a className={styles.report} href={siteMigration.href} target="_blank" rel="noopener noreferrer">
    <span className={styles.note}>{siteMigration.label} <ArrowUpRight size={15} aria-hidden /></span>
    <span className={styles.files}>pages/Index.mdx <ArrowRight size={16} aria-hidden /> dist/index.html</span>
    <span>35 页网址不变<span className={styles.detail}>，少生成 35 个临时 TSX 文件。</span></span>
  </a>
}

function ProjectLinks({ links, titleId }: { links: Project['links']; titleId?: string }) {
  return <ul className={styles.links}>
    {links.map(link => <li key={link.href}>
      {link.href.startsWith('/')
        ? <Link to={link.href} className={link.primary ? styles.primary : undefined} aria-describedby={titleId}>
            {link.label}<ArrowRight size={15} aria-hidden />
          </Link>
        : <a id={link.id} className={link.primary ? styles.primary : undefined}
            href={link.href} target="_blank" rel="noopener noreferrer" aria-describedby={titleId}>
            {link.label}<ArrowUpRight size={15} aria-hidden />
          </a>}
    </li>)}
  </ul>
}

function ProjectNavigation() {
  const nav = useRef<HTMLElement>(null)
  const [active, setActive] = useState<string>()

  useEffect(() => {
    const bar = nav.current
    const directory = bar?.parentElement
    if (!bar || !directory) return
    const groups = projectGroups.map(group => document.getElementById(group.id)).filter(element => element !== null)
    let toolbarHeight = 0
    // Short groups can share the same scroll position at the end of the page.
    const visibleTarget = () => groups.find(group => group.matches(':target') && group.getBoundingClientRect().top >= toolbarHeight - 1)
    const onHashChange = () => {
      const target = visibleTarget()
      if (target) setActive(target.id)
    }
    window.addEventListener('hashchange', onHashChange)
    const stop = observePagePosition(directory, bar, () => {
      toolbarHeight = bar.offsetHeight
      directory.style.setProperty('--category-height', toolbarHeight + 'px')
    }, ({ height, atEnd }) => {
      const line = Math.min(toolbarHeight + 120, height / 2)
      setActive((atEnd ? visibleTarget() : undefined)?.id ?? currentSection(groups, line, atEnd)?.id)
    })
    return () => {
      stop()
      window.removeEventListener('hashchange', onHashChange)
      directory.style.removeProperty('--category-height')
    }
  }, [])

  return <nav ref={nav} aria-label="项目分类" className={styles.categoryNav}>
    <ul>
      {projectGroups.map(group => <li key={group.id}>
        <a href={`#${group.id}`} aria-current={active === group.id ? 'location' : undefined}>{group.title}</a>
      </li>)}
    </ul>
  </nav>
}

function ProjectList({ projects }: { projects: readonly Project[] }) {
  return <ul className={styles.projectList}>
    {projects.map(project => {
      const entryId = `project-${project.id}`
      const titleId = `${entryId}-title`

      return <li key={project.id}>
        <article id={entryId} tabIndex={-1} aria-labelledby={titleId} className={styles.project}>
          <div>
            <h3 id={titleId}>{project.title}</h3>
            <p>{project.description}</p>
            <RelatedTools kind="project" id={project.id} />
          </div>
          <div className={styles.destinations}>
            <ProjectLinks links={project.links} titleId={titleId} />
            {project.id === 'sentence-workbench' && <details className={styles.extra}>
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

const showcases = {
  webprobe: { Icon: Activity, Preview: WebProbeScreenshot },
  assettally: { Icon: Gauge, Preview: AssetExample },
  sidepages: { Icon: FileCode2, Preview: MigrationExample },
}

export default function Projects() {
  return <div className={styles.page}>
    <header className={styles.header}>
      <h1>项目</h1>
      <p>前端工程与 AI 应用</p>
    </header>

    <section aria-label="精选项目" className={styles.featured}>
      <ul className={styles.featureGrid}>
        {featuredProjects.map(project => {
          const entryId = `project-${project.id}`
          const titleId = `${entryId}-title`
          const { Icon, Preview } = showcases[project.id]

          return <li key={project.id}>
            <article id={entryId} tabIndex={-1} aria-labelledby={titleId} className={styles.featureCard}>
              <div className={styles.featureHeading}>
                <h2 id={titleId}><Icon className={styles.symbol} aria-hidden />{project.title}</h2>
                <ProjectLinks links={project.links} titleId={titleId} />
              </div>
              <FeaturedDescription project={project} />
              <Preview />
            </article>
          </li>
        })}
      </ul>
    </section>

    <ProjectNavigation />

    {projectGroups.map(group => <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} tabIndex={-1} className={styles.group}>
      <h2 id={`${group.id}-title`} className={styles.sectionTitle}>{group.title}<span aria-hidden>{group.projects.length} 项</span></h2>
      <ProjectList projects={group.projects} />
    </section>)}

    <details className={styles.archive}>
      <summary>早期项目与实验 <span>{earlyProjects.length} 项</span></summary>
      <ProjectList projects={earlyProjects} />
    </details>

    <nav aria-label="开源账号" className={styles.profiles}>
      <ProjectLinks links={projectProfiles} />
    </nav>
  </div>
}
