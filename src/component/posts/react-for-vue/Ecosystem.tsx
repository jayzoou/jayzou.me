import { Link } from 'react-router-dom'

const paths = [
  {
    title: '做 Agent', start: '先读一次发送，再跟着一条回复找到工具卡。', href: '#heading-6',
    steps: [
      ['Vue 组件', 'React + TypeScript', '先读懂 TSX 里的事件、属性和消息类型。给助手气泡加一个重试按钮。', 'React 与 TypeScript', 'https://react.dev/learn/typescript'],
      ['手写流式请求', 'AI SDK · useChat', '已有消息协议时，找到谁发送、谁停止、谁把 parts 画成文字或工具卡。', '站内 · 接收回复', '/posts/ai/llm-sse-to-ai-sdk/#heading-2'],
      ['Nuxt', 'Next.js', '项目使用 App Router 时，区分服务器组件和客户端组件。试着找出处理点击的文件，以及在服务端调用模型的文件。', '服务端与客户端组件', 'https://nextjs.org/docs/app/getting-started/server-and-client-components'],
      ['请求超时', 'Agent 工具循环', '工具失败后，检查是继续推理还是停止整轮运行。把失败原因显示在工具卡中。', '站内 · 工具超时', '/posts/ai/agent-loop-guardrails-mcp/#heading-3'],
    ],
  },
  {
    title: '写业务页面', start: '先用熟悉的 Vite 打开一个组件，再按页面需求选工具。', href: '#heading-2',
    steps: [
      ['Vite', 'Vite + React', '做独立演示时可以沿用 Vite。换到 react-ts 模板，先做一个能输入内容的页面。', 'Vite 入门', 'https://vite.dev/guide/'],
      ['Vue Router', 'React Router', '希望刷新后保留会话时，把会话 ID 放进路由参数。再用浏览器后退切回上一段对话。', '选择路由模式', 'https://reactrouter.com/start/modes'],
      ['Element Plus', 'Ant Design / MUI', '做后台表格时，先试一份会话列表的筛选和分页。优先沿用团队已有的组件库。', 'Ant Design 表格', 'https://ant.design/components/table-cn/'],
      ['组件样式', 'Tailwind CSS / shadcn/ui', '前者提供样式工具类，后者提供项目可直接改的组件代码。试着改出一个工具结果面板。', 'shadcn/ui 文档', 'https://ui.shadcn.com/docs'],
      ['VueUse', '自定义 Hook / ahooks', '遇到可复用的交互，先抽一个 Hook，再看看已有工具能否覆盖。练习把滚动跟随从聊天窗口里拆出来。', '自定义 Hook', 'https://react.dev/learn/reusing-logic-with-custom-hooks'],
    ],
  },
  {
    title: '管理数据', start: '先确定谁需要这份状态，看看局部 state 能不能解决。', href: '#heading-4',
    steps: [
      ['父子组件', '状态提升', '输入框和预览区同时显示草稿时，共同父组件保存一份值就够了。', '共享状态', 'https://react.dev/learn/sharing-state-between-components'],
      ['provide / inject', 'Context + useReducer', '侧栏和聊天区相隔多层时，用 Context 传递会话。切换和删除规则变多时用 reducer 组织更新。', '组合使用', 'https://react.dev/learn/scaling-up-with-reducer-and-context'],
      ['Pinia / Vuex', 'Zustand / Redux Toolkit', '许多组件要独立订阅跨页状态时再评估 store。先列出哪些操作会改动当前会话。', 'Redux Toolkit 入门', 'https://redux-toolkit.js.org/tutorials/quick-start'],
      ['远端数据缓存', 'TanStack Query / SWR', '服务器历史需要缓存、刷新和失效时，给每个会话独立的查询键。把历史记录和当前回复分开。', 'TanStack Query 概览', 'https://tanstack.com/query/latest/docs/framework/react/overview'],
    ],
  },
] as const

export type Track = typeof paths[number]['title']

export function Ecosystem({ selected, choose }: { selected: Track; choose: (track: Track) => void }) {
  return <div className="rv-map">
    <div role="group" aria-label="选择学习目标" className="rv-options" data-knowledge-exclude="">
      {paths.map(({ title }) =>
        <button key={title} aria-pressed={selected === title} onClick={() => choose(title)}>{title}</button>)}
    </div>
    {paths.map(({ title, start, href, steps }) =>
      <section aria-label={title} key={title} data-selected={selected === title}>
        <a href={href} className="rv-map-start">{start} 回到练习 ↑</a>
        <ol>
          {steps.map(([from, to, reason, label, url]) =>
            <li key={from}>
              <div><span>{from}</span> → <b>{to}</b></div>
              <p>{reason}</p>
              {url.startsWith('/') ? <Link to={url}>{label} →</Link> : <a href={url}>{label} ↗</a>}
            </li>)}
        </ol>
      </section>)}
  </div>
}
