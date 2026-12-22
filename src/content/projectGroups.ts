import { readingLink, works } from './catalog.ts'
import {
  askLOL, assetTally, coach, github, npmPackage, sentence, sidePages, site, webProbe, workflow, type Project,
} from './projects.ts'

// Companion pages stay at their original URLs and share one project entry.
function interactiveProject(id: string): Project {
  const work = works.find(group => group.id === id)
  if (!work) throw new Error('Unknown interactive project: ' + id)
  return {
    id, title: work.label, description: work.description,
    links: work.articles.filter(item => item.status === 'published').map((item, index) => ({
      label: item.part ?? item.title, href: readingLink(item), primary: !index,
    })),
  }
}

export const featuredProjects = [
  { ...coach, links: interactiveProject(coach.id).links }, site, sidePages,
] as const

export const projectGroups: readonly { id: string; title: string; shortTitle: string; projects: readonly Project[] }[] = [
  {
    id: 'applications',
    title: 'AI 应用',
    shortTitle: '应用',
    projects: [sentence, askLOL],
  },
  {
    id: 'examples',
    title: '交互示例',
    shortTitle: '示例',
    projects: [
      interactiveProject('ticket-lab'),
      interactiveProject('react-workshop'),
      interactiveProject('click-lab'),
      interactiveProject('festival'),
      {
        id: 'site-examples',
        title: '博客里的交互',
        description: '给两只猫点赞，再看看目录怎样找到正在读的章节。',
        links: [
          { label: '点赞与闭包', href: '/posts/js_core/', primary: true },
          { label: '目录与二分查找', href: '/posts/algorithm/binary_search/' },
        ],
      },
    ],
  },
  {
    id: 'dev-tools',
    title: '工程实践',
    shortTitle: '工程',
    projects: [
      workflow,
      webProbe,
      assetTally,
      {
        id: 'letjs',
        title: 'letjs',
        description: '在浏览器里运行 JavaScript，借助语法树插桩，逐步观察变量的值怎样变化。',
        links: [{ label: '在线体验', href: 'https://pageignore.github.io/letjs/' }, github('pageignore/letjs')],
      },
    ],
  },
  {
    id: 'frontend-libraries',
    title: '开源组件',
    shortTitle: '组件',
    projects: [
      {
        id: 'usemodal-vue3',
        title: 'usemodal-vue3',
        description: '即使数据返回的先后顺序不同，也能让多个 Vue 3 弹窗按设定的顺序出现。',
        links: [github('usemodal-vue3/usemodal-vue3'), npmPackage('usemodal-vue3')],
      },
    ],
  },
]

export const projects: readonly Project[] = [...featuredProjects, ...projectGroups.flatMap(group => group.projects)]
