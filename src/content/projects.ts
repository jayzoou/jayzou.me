type ProjectLink = { label: string; href: string; primary?: boolean; id?: string }

export interface Project {
  id: string
  title: string
  description: string
  links: readonly ProjectLink[]
  packages?: readonly ProjectLink[]
}

const github = (repository: string, label = 'GitHub'): ProjectLink => ({ label, href: `https://github.com/${repository}` })
const npmPackage = (name: string, label = 'npm'): ProjectLink => ({ label, href: `https://www.npmjs.com/package/${name}` })

export const projectProfiles = [
  { label: 'GitHub', href: 'https://github.com/jayzoou' },
  { label: 'npm · jayzoou', href: 'https://www.npmjs.com/~jayzoou' },
  { label: 'npm · ignorezyt', href: 'https://www.npmjs.com/~ignorezyt' },
] as const

const webProbe = {
  id: 'webprobe',
  title: 'WebProbe',
  description: '在浏览器里复现问题，对比截图和性能基线，判断新版本能否发布。',
  links: [github('jayzoou/WebProbe/blob/main/docs/v3-release-quality.md', '发布流程'), github('jayzoou/WebProbe')],
} as const satisfies Project

const assetTally = {
  id: 'assettally',
  title: 'AssetTally',
  description: '在 Vite 构建时优化图片和加载顺序，用浏览器对比下载量和首屏耗时。',
  links: [
    { label: '官网', href: 'https://jayzoou.github.io/AssetTally/zh/', primary: true },
    github('jayzoou/AssetTally'),
    npmPackage('assettally'),
  ],
} as const satisfies Project

export const sidePages = {
  id: 'sidepages',
  title: 'SidePages',
  description: '为已有的 React 或 Vue 应用生成静态页，按页启用交互。',
  links: [
    { label: '官网', href: 'https://jayzoou.github.io/sidepages/', primary: true },
    github('jayzoou/sidepages'),
    npmPackage('sidepages'),
  ],
} as const satisfies Project

export const siteMigration = github('jayzoou/jayzou.me/blob/main/docs/sidepages-migration.md', '本站迁移实测')
export const assetBenchmark = github('jayzoou/jayzou.me/blob/main/docs/assettally.md', '本站优化实测')
export const featuredProjects = [webProbe, sidePages, assetTally] as const

export const projectGroups: readonly { id: string; title: string; projects: readonly Project[] }[] = [
  {
    id: 'applications',
    title: '在线体验',
    projects: [
      {
        id: 'jayzou',
        title: '本站与阿橘',
        description: '我把博客做成了一个互动示例。点开代码高亮、技能连线或阿橘的回复，看看背后的实现和源码。',
        links: [
          { label: '这个博客是怎么做的？', href: '/inside/', primary: true },
          { label: '看回复回放', href: '/ask/#explore=reply-demo' },
          github('jayzoou/jayzou.me/tree/main/src', '前端源码'),
          github('jayzoou/jayzou.me/tree/main/server', '后端源码'),
        ],
      },
      {
        id: 'sentence-workbench',
        title: '句间',
        description: '练习英文回译和写作，逐条接受 AI 批注，随时回看上一稿。',
        links: [github('jayzoou/learn-english-with-ai')],
      },
      {
        id: 'asklol',
        title: 'AskLOL · 英雄联盟问答',
        description: '用自然语言查询英雄技能、选手和赛事，也可以查云顶之弈的棋子和羁绊。',
        links: [{ label: '打开 AskLOL', href: 'https://asklol.com/', primary: true }],
      },
    ],
  },
  {
    id: 'dev-tools',
    title: '工程实践',
    projects: [
      {
        id: 'ai-frontend-workflow',
        title: 'AI 协作与验收',
        description: '用 AI Frontend Workflow 定义任务、运行检查并生成报告。也可以看 Agent Skills 如何把文档整理成学习笔记。',
        links: [
          github('jayzoou/ai-frontend-workflow', '工作流与 CLI'),
          { ...github('jayzoou/agent-skills', 'Agent Skills'), id: 'project-agent-skills' },
        ],
      },
      {
        id: 'interview-coach',
        title: '两个标签页同时保存，谁会覆盖谁？',
        description: '在面试助手的交互教程里试试并发提交，看看版本号如何保护新答案。学习工作台还会保存追问和复习进度。',
        links: [
          { label: '交互教程', href: '/posts/ai/llm-sse-to-ai-sdk/#heading-6', primary: true },
          github('jayzoou/interview-coach', '面试助手'),
          { ...github('jayzoou/ai-learning-workbench', '学习工作台'), id: 'project-ai-learning-workbench' },
        ],
      },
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

export const earlyProjects: readonly Project[] = [
  {
    id: 'vue-router-push',
    title: 'vue-router-push',
    description: '用一条命令创建 Vue 页面并写入路由配置。',
    links: [github('pageignore/vue-router-push'), npmPackage('vue-router-push')],
  },
  {
    id: 'vue-use-sync',
    title: 'vue-use-sync',
    description: '用于简化 Vue 异步操作的辅助库。',
    links: [github('pageignore/vue-use-sync'), npmPackage('vue-use-sync')],
  },
  {
    id: 'tuyo',
    title: 'tuyo',
    description: '统一的 JavaScript 数据操作工具集，包含值比较和数组排序。',
    links: [github('pageignore/tuyo'), npmPackage('tuyo', 'npm · tuyo')],
    packages: ['is-same-value', 'sort-free', '@tuyo/is-same', '@tuyo/sort'].map(name => npmPackage(name, name)),
  },
  {
    id: 'huoyan',
    title: '火眼物体识别助手',
    description: '用于物体识别的小程序和配套的图片识别服务。',
    links: [github('jayzoou/huoyan', '小程序源码'), github('jayzoou/huoyan-serve', '服务端源码')],
  },
]
