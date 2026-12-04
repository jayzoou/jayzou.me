const projects = [
  {
    title: '英雄联盟问答',
    description: '查询英雄、技能、选手、赛事和云顶之弈的 AI 问答平台。',
    href: 'https://asklol.com/',
    destination: '访问网站',
  },
  {
    title: 'vite-react-static',
    description: '面向 React 18+ 的静态站点生成工具。',
    href: 'https://github.com/jayzoou/vite-react-static',
    destination: 'GitHub',
  },
  {
    title: 'MCP Optimizer',
    description: '通过 Lighthouse 生成页面性能报告的工具。',
    href: 'https://www.npmjs.com/package/mcp-optimizer',
    destination: 'npm',
  },
  {
    title: 'MCP Icon',
    description: '搜索和生成图标的工具。',
    href: 'https://github.com/jayzoou/MCP-Icon',
    destination: 'GitHub',
  },
]

const Projects = () => <div className="projects-page">
  <h1>项目</h1>
  <ul className="projects-grid">{projects.map(project => <li key={project.title}>
    <a className="project-card" href={project.href} target="_blank" rel="noopener noreferrer">
      <h2>{project.title}</h2>
      <p>{project.description}</p>
      <span>{project.destination} <span aria-hidden="true">↗</span></span>
    </a>
  </li>)}</ul>
</div>

export default Projects
