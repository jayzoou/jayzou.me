type ProjectLink = { label: string; href: string }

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

const webProbe: Project = {
  id: 'webprobe',
  title: 'WebProbe',
  description: '用于网页检测、问题留证和发布回归的质量工作台。',
  links: [github('jayzoou/WebProbe')],
}

const englishWorkbench: Project = {
  id: 'sentence-workbench',
  title: '句间',
  description: 'AI 辅助的英语文字学习工作台，把阅读和练习放在一起。',
  links: [github('jayzoou/learn-english-with-ai')],
}

const viteReactStatic: Project = {
  id: 'vite-react-static',
  title: 'vite-react-static',
  description: '用 Vite 为 React 应用生成静态页面，曾用于构建本站。',
  links: [github('jayzoou/vite-react-static'), npmPackage('vite-react-static')],
}

export const sidePages: Project = {
  id: 'sidepages',
  title: 'SidePages',
  description: '为 Vite 的 React 和 Vue 应用生成静态页，可按页启用交互。本站用它构建文章。',
  links: [github('jayzoou/sidepages'), npmPackage('sidepages')],
}

export const featuredProjects = [webProbe, englishWorkbench, viteReactStatic] as const

export const projectGroups: readonly { id: string; title: string; projects: readonly Project[] }[] = [
  {
    id: 'applications',
    title: '应用与工作台',
    projects: [
      {
        id: 'asklol',
        title: '英雄联盟问答',
        description: '查询英雄、技能、选手、赛事和云顶之弈的 AI 问答应用。',
        links: [{ label: '在线体验', href: 'https://asklol.com/' }],
      },
      {
        id: 'ai-learning-workbench',
        title: 'AI 学习工作台',
        description: '在同一个地方整理问题、练习答案和 AI 追问，并跟踪复习进度。',
        links: [github('jayzoou/ai-learning-workbench')],
      },
      {
        id: 'interview-coach',
        title: '前端面试刷题助手',
        description: '提交面试练习答案，在网页里查看 AI 反馈。',
        links: [github('jayzoou/interview-coach')],
      },
      {
        id: 'jayzou',
        title: '个人站与数字助手',
        description: '静态博客与交互演示，附带可以引用站内文章的数字助手。',
        links: [github('jayzoou/jayzou.me', '前端源码'), github('jayzoou/jayzou-api', '后端源码')],
      },
    ],
  },
  {
    id: 'dev-tools',
    title: '开发工具',
    projects: [
      sidePages,
      {
        id: 'mcp-optimizer',
        title: 'MCP Optimizer',
        description: '用 Lighthouse 生成网页质量报告，给 AI 助手提供优化依据。',
        links: [github('jayzoou/MCP-Optimizer'), npmPackage('mcp-optimizer')],
      },
      {
        id: 'mcp-icon',
        title: 'MCP Icon',
        description: '用于搜索和生成 SVG 图标的 MCP 服务。',
        links: [github('jayzoou/MCP-Icon')],
      },
      {
        id: 'ai-frontend-workflow',
        title: 'AI Frontend Workflow',
        description: '为前端项目组织任务规格、AI 协作和自动化验收的工程模板。',
        links: [github('jayzoou/ai-frontend-workflow')],
      },
      {
        id: 'agent-skills',
        title: 'Agent Skills',
        description: '可独立安装的 Codex 技能，附有真实文档和使用示例。',
        links: [github('jayzoou/agent-skills')],
      },
      {
        id: 'letjs',
        title: 'letjs',
        description: '在浏览器里编辑并运行 JavaScript 的在线工具。',
        links: [{ label: '在线体验', href: 'https://pageignore.github.io/letjs/' }, github('pageignore/letjs')],
      },
      {
        id: 'vue-router-push',
        title: 'vue-router-push',
        description: '用一条命令创建 Vue 页面并写入路由配置。',
        links: [github('pageignore/vue-router-push'), npmPackage('vue-router-push')],
      },
    ],
  },
  {
    id: 'frontend-libraries',
    title: '前端库与组件',
    projects: [
      {
        id: 'usemodal-vue3',
        title: 'usemodal-vue3',
        description: 'Vue 3 的弹窗管理工具，支持多弹窗有序弹出。',
        links: [github('usemodal-vue3/usemodal-vue3'), npmPackage('usemodal-vue3')],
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
    ],
  },
]

export const earlyProjects: readonly Project[] = [
  {
    id: 'huoyan',
    title: '火眼物体识别助手',
    description: '用于物体识别的小程序和配套的图片识别服务。',
    links: [github('jayzoou/huoyan', '小程序源码'), github('jayzoou/huoyan-serve', '服务端源码')],
  },
  {
    id: 'simple-ai',
    title: '早期 AI 助手',
    description: '一个简单的个人 AI 助手实验。',
    links: [github('jayzoou/ai')],
  },
  {
    id: 'flutter-demo',
    title: 'Flutter Demo',
    description: 'Flutter 应用开发练习。',
    links: [github('jayzoou/flutter-demo')],
  },
]
