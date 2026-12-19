import { ArrowUpRight, FileCode2, Languages } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { earlyProjects, featuredProjects, projectGroups, projectProfiles, type Project } from '../content/projects'
import webProbeScreenshot from '../../pages/projects/assets/webprobe-release-center.webp'
import { currentSection, observePagePosition } from '../lib/observePagePosition'
import MediaPreview from './MediaPreview'
import styles from './Projects.module.css'

function WebProbeScreenshot() {
  const [trigger, setTrigger] = useState<HTMLButtonElement>()

  return <>
    <button type="button" className={`article-image ${styles.screenshotTrigger}`} aria-label="放大 WebProbe 截图"
      aria-haspopup="dialog" onClick={event => setTrigger(event.currentTarget)}>
      <img className={styles.screenshot} src={webProbeScreenshot}
        alt="WebProbe 发布中心，展示示例文档站的版本记录与质量策略" width={1120} height={766} />
      <span className="article-image-zoom" aria-hidden="true">放大</span>
    </button>
    {trigger && <MediaPreview src={webProbeScreenshot} label="WebProbe 发布中心截图" trigger={trigger}
      fitToScreen onClose={() => setTrigger(undefined)} />}
  </>
}

function ProjectLinks({ links, titleId }: { links: Project['links']; titleId?: string }) {
  return <ul className={styles.links}>
    {links.map(link => <li key={link.href}>
      <a className={link.primary ? styles.primary : undefined}
        href={link.href} target="_blank" rel="noopener noreferrer" aria-describedby={titleId}>
        {link.label}<ArrowUpRight size={15} aria-hidden />
      </a>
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
    const stop = observePagePosition(directory, bar, () => {
      toolbarHeight = bar.offsetHeight
      directory.style.setProperty('--category-height', toolbarHeight + 'px')
    }, ({ height, atEnd }) => {
      // Expanding packages can move the end of the document without moving its last heading.
      const line = Math.max(toolbarHeight + 32, height / 2)
      setActive(currentSection(groups, line, atEnd)?.id)
    })
    return () => {
      stop()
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
          </div>
          <div className={styles.destinations}>
            <ProjectLinks links={project.links} titleId={titleId} />
            {project.packages && <details className={styles.packages}>
              <summary>相关 npm 包</summary>
              <ProjectLinks links={project.packages} titleId={titleId} />
            </details>}
          </div>
        </article>
      </li>
    })}
  </ul>
}

export default function Projects() {
  return <div className={styles.page}>
    <header className={styles.header}>
      <h1>项目</h1>
      <p>AI 应用、开发工具和前端开源库。</p>
    </header>

    <section aria-label="精选项目" className={styles.featured}>
      <ul className={styles.featureGrid}>
        {featuredProjects.map(project => {
          const entryId = `project-${project.id}`
          const titleId = `${entryId}-title`
          const split = project.description.indexOf('，') + 1

          return <li key={project.id}>
            <article id={entryId} tabIndex={-1} aria-labelledby={titleId} className={styles.featureCard}>
              {project.id === 'sentence-workbench' && <Languages className={styles.symbol} aria-hidden />}
              {project.id === 'sidepages' && <FileCode2 className={styles.symbol} aria-hidden />}
              <h2 id={titleId}>{project.title}</h2>
              <p>{project.description.slice(0, split)}<span>{project.description.slice(split)}</span></p>
              {project.id === 'webprobe' && <WebProbeScreenshot />}
              <ProjectLinks links={project.links} titleId={titleId} />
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
