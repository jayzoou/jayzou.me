import { useState } from 'react'
import { earlyProjects, featuredProjects, projectGroups, projectProfiles, type Project } from '../content/projects'
import webProbeScreenshot from '../../pages/projects/assets/webprobe-release-center.webp'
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

function ProjectLinks({ links, titleId }: { links: Project['links']; titleId: string }) {
  return <ul className={styles.links}>
    {links.map(link => <li key={link.href}>
      <a href={link.href} target="_blank" rel="noopener noreferrer" aria-describedby={titleId}>
        {link.label}<span aria-hidden="true">↗</span>
      </a>
    </li>)}
  </ul>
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

          return <li key={project.id}>
            <article id={entryId} aria-labelledby={titleId} className={styles.featureCard}>
              <h2 id={titleId}>{project.title}</h2>
              <p>{project.description}</p>
              {project.id === 'webprobe' && <WebProbeScreenshot />}
              <ProjectLinks links={project.links} titleId={titleId} />
            </article>
          </li>
        })}
      </ul>
    </section>

    <nav aria-label="项目分类" className={styles.categoryNav}>
      <ul>
        {projectGroups.map(group => <li key={group.id}><a href={`#${group.id}`}>{group.title}</a></li>)}
      </ul>
    </nav>

    {projectGroups.map(group => <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} tabIndex={-1} className={styles.group}>
      <h2 id={`${group.id}-title`} className={styles.sectionTitle}>{group.title}</h2>
      <ProjectList projects={group.projects} />
    </section>)}

    <details className={styles.archive}>
      <summary>早期项目与实验 <span>{earlyProjects.length} 项</span></summary>
      <ProjectList projects={earlyProjects} />
    </details>

    <nav aria-label="开源账号" className={styles.profiles}>
      <ul className={styles.links}>
        {projectProfiles.map(profile => <li key={profile.href}>
          <a href={profile.href} target="_blank" rel="noopener noreferrer">
            {profile.label}<span aria-hidden="true">↗</span>
          </a>
        </li>)}
      </ul>
    </nav>
  </div>
}
