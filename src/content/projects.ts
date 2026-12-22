export type ProjectLink = { label: string; href: string; primary?: boolean; id?: string }

export interface Project {
  id: string
  title: string
  searchTerms?: readonly string[]
  summary?: string
  description: string
  links: readonly ProjectLink[]
  packages?: readonly ProjectLink[]
}

export const github = (repository: string, label = 'GitHub'): ProjectLink => ({ label, href: `https://github.com/${repository}` })
export const npmPackage = (name: string, label = 'npm'): ProjectLink => ({ label, href: `https://www.npmjs.com/package/${name}` })

export const projectProfiles = [
  { label: 'GitHub', href: 'https://github.com/jayzoou' },
  { label: 'npm · jayzoou', href: 'https://www.npmjs.com/~jayzoou' },
  { label: 'npm · ignorezyt', href: 'https://www.npmjs.com/~ignorezyt' },
] as const

type FeaturedProject = Project & {
  summary: string
  scenario?: string
  action: string
  more: readonly ProjectLink[]
}

export const replyReplay = { label: '看回复回放', href: '/ask/#explore=reply-demo' } as const

export const site = {
  id: 'jayzou',
  title: '本站与阿橘',
  searchTerms: ['本站', '阿橘', '问阿橘', 'AI 助手', 'RAG', '语序实验'],
  summary: '阿橘怎样跳过模型，直接找到原文',
  scenario: '阿橘帮你找文章，也能对照原文讲解。',
  description: '找 RAG 文章，需要问大模型吗？',
  action: '看实录',
  links: [
    { label: '本站幕后', href: '/inside/' },
    replyReplay,
  ],
  more: [
    { label: '读语序实验', href: '/posts/ai/aju-article-lookup/' },
    github('jayzoou/jayzou.me/tree/main/src', '前端源码'),
    github('jayzoou/jayzou.me/tree/main/server', '后端源码'),
  ],
} as const satisfies FeaturedProject

export const coach = {
  id: 'interview-coach',
  title: '面试教练',
  searchTerms: ['面试', '面试助手', '断线', '断流', '会话恢复', '保存失败', '回执丢失', 'AI SDK', 'SSE'],
  summary: '模拟断线，看看哪条回复能找回来',
  scenario: '选个方向练面试，答完看评分、反馈和追问。',
  description: '断线后，刚才的回复还在吗？',
  action: '模拟断线',
  more: [
    { label: '两个标签页同时保存', href: '/posts/ai/llm-sse-to-ai-sdk/#heading-6' },
    github('jayzoou/interview-coach', '面试助手'),
    { ...github('jayzoou/ai-learning-workbench', '学习工作台'), id: 'project-ai-learning-workbench' },
  ],
} as const satisfies Omit<FeaturedProject, 'links'>

export const workflow = {
  id: 'ai-frontend-workflow',
  title: 'AI 协作与验收',
  searchTerms: ['Codex', '2 px', 'AI 编程', '动画验收'],
  summary: '和 Codex 追查多出的 2 px',
  description: '截图漏掉的 2\u00a0px 怎么查？',
  action: '看验收',
  links: [
    { label: 'Codex 提问实验', href: '/posts/ai/codex-independent-judgment/' },
  ],
  more: [
    { label: '读排查过程', href: '/posts/ai/codex-animation-check/' },
    { label: '读全栈工作流', href: '/posts/ai/ai-fullstack-workflow/' },
    { label: '试试订单请求竞态', href: '/posts/ai/codex-order-lab/#heading-9' },
    { label: '试试话题空间', href: '/posts/?topic=training' },
    github('jayzoou/ai-frontend-workflow', '工作流与 CLI'),
    { ...github('jayzoou/agent-skills', 'Agent Skills'), id: 'project-agent-skills' },
  ],
} as const satisfies FeaturedProject

export const webProbe = {
  id: 'webprobe',
  title: 'WebProbe',
  description: '在浏览器里复现问题，对比截图和性能基线，判断新版本能否发布。',
  links: [github('jayzoou/WebProbe/blob/main/docs/v3-release-quality.md', '发布流程'), github('jayzoou/WebProbe')],
} as const satisfies Project

export const preloadReport = github('jayzoou/jayzou.me/blob/main/docs/assettally.md', '本站优化实测')

export const assetTally = {
  id: 'assettally',
  title: 'AssetTally',
  description: '在 Vite 构建时优化图片和加载顺序。本站 10 页新增 27 条预加载提示，模拟手机上《简明 JavaScript》的 React 接管提前约 50 ms。',
  links: [
    preloadReport,
    { label: '官网', href: 'https://jayzoou.github.io/AssetTally/zh/', primary: true },
    github('jayzoou/AssetTally'),
    npmPackage('assettally'),
  ],
} as const satisfies Project

export const sidePages = {
  id: 'sidepages',
  title: 'SidePages',
  summary: '换了静态页生成方式，35 页网址不变',
  scenario: '我用 SidePages 把 MDX 文章转成静态网页。',
  description: '升级后，35 页旧链接还能用吗？',
  action: '看迁移',
  links: [
    { label: '官网', href: 'https://jayzoou.github.io/sidepages/' },
    github('jayzoou/sidepages'),
    npmPackage('sidepages', 'npm 包'),
  ],
  more: [
    { label: '看静态页生成', href: '/inside/?spot=hydrate' },
    github('jayzoou/jayzou.me/blob/main/docs/sidepages-migration.md', '本站迁移实测'),
  ],
} as const satisfies FeaturedProject

export const sentence = {
  id: 'sentence-workbench',
  title: '句间',
  summary: '试着接受一条英文批注，再撤销修改',
  description: '练习英文回译和写作，逐条接受 AI 批注，随时回看上一稿。',
  links: [github('jayzoou/learn-english-with-ai')],
} as const

export const askLOL = {
  id: 'asklol',
  title: 'AskLOL · 英雄联盟问答',
  summary: '用一句话查英雄技能、选手或赛事',
  description: '用自然语言查询英雄技能、选手和赛事，也可以查云顶之弈的棋子和羁绊。',
  links: [{ label: '打开 AskLOL', href: 'https://asklol.com/', primary: true }],
} as const

export const homeProjects = [coach, site, sidePages] as const
export const assistantProjects = [sentence, askLOL, sidePages] as const
export const projectCases = [...homeProjects, workflow] as const
export const projectPath = (id: string) => '/projects/#project-' + id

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
