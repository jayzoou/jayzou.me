import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import type { Track } from './Ecosystem'

type Entry = [vue: string, react: string, code: string, note: string, chapter: number, aliases: string, track?: Track]
const entries: Entry[] = [
  ['ref / reactive', 'useState', 'const [n, setN] = useState(1)', '页面要显示的数交给 state。依赖前值累加时写 setN(x => x + 1)。想记住 DOM 节点则看「模板 ref」。', 1, 'data 响应式 快照 丢字 为什么丢字 连加 闭包 追加 批处理'],
  ['script setup', '函数组件与 Hook', 'function App() { const [n, setN] = useState(1); return <p>{n}</p> }', '组件函数会随渲染重复执行。React 为这个组件保存 state，每次调用 useState 都能取到本次的值。第一章可展开完整 App.tsx。', 1, 'hooks 初次渲染 初始化 组件函数 挂载 入口 App.vue'],
  ['computed', '渲染时计算', 'const total = price * count', '普通派生值直接算。计算确实昂贵时，再考虑用 useMemo 缓存结果。', 3, '计算属性 缓存 useMemo 派生 小计'],
  ['v-model', '受控输入', '<input value={text} onChange={e => setText(e.target.value)} />', '值由组件提供，输入时把新值传回来。自定义组件也可以约定自己的回调。', 3, '双向绑定 草稿 输入框 表单 modelValue update:modelValue onChange @input :value :disabled'],
  ['watch / watchEffect', '事件或 useEffect', 'useEffect(() => subscribe(id), [id])', '这里 subscribe 返回取消订阅的函数。点击发送放在事件里，派生值直接算，订阅才需要同步。', 5, '监听 侦听 依赖数组 副作用 订阅 清理 deps cleanup []'],
  ['模板 ref', 'useRef', 'const box = useRef<HTMLInputElement>(null)', '用 ref={box} 取得输入框。改 box.current 本身不会触发渲染，也能用它记住请求句柄。', 3, 'DOM 聚焦 focus 引用 定时器'],
  ['template / 插值', 'JSX / TSX', '<p>{message.text}</p>', '花括号里放 JavaScript 表达式。组件名首字母大写，标签要闭合。', 2, '模板 双花括号'],
  ['v-bind / :title', 'JSX 属性', '<p title={m.text} className="bubble" />', '固定文字用引号，动态值用花括号。Vue 的 :title="m.text" 在这里写成 title={m.text}。', 2, '属性绑定 绑定属性 动态属性 :class 样式'],
  ['v-if / v-show', '条件渲染', '{busy ? <Stop /> : <Send />}', '切换组件会影响局部状态。仅想隐藏、保留组件时可用 hidden 或 CSS。', 2, '条件 显示 隐藏 三元'],
  ['v-for', '用 map 渲染列表', 'rows.map(r => <Row key={r.id} row={r} />)', '每一项返回一个元素。给它稳定的 key，方便 React 在下一次渲染中认出它。', 2, '循环 遍历'],
  [':key', '组件身份与重置', '<Draft key={roomId} />', '同级使用稳定 ID。换 key 会重建组件，想找回旧草稿还得按会话保存。', 4, '排序 身份 串台 状态提升 重建'],
  ['reactive 对象与数组', '不可变更新', 'setRows(old => [...old, row])', '新增时创建新数组。修改某一行用 map，删除用 filter，避免直接 push 到原来的 state。', 4, '数组更新 更新数组 对象更新 更新对象 引用相等 Object.is splice 展开运算符'],
  ['@click / methods', 'onClick', '<button onClick={send}>发送</button>', '传入函数，带参数可写 () => send(id)。不要在渲染时提交。', 2, '事件 v-on 函数 点击'],
  ['props / emit', '属性与回调', '<Row item={item} onRetry={retry} />', '子组件读 item，调用 onRetry(item.id) 报告意图，由父组件决定如何改数据。', 2, 'defineProps defineEmits 父子组件 通信 传值 callback'],
  ['slot / 作用域插槽', 'children 与渲染函数', '<Bubble actions={<Retry />}>{text}</Bubble>', '默认内容从 children 读。具名内容可用属性，依赖子组件数据时可传 render 函数。', 2, '插槽 render props'],
  ['nextTick', '按 DOM 操作选时机', 'input.current?.focus()', '已有元素可以在事件里聚焦。等新节点用回调 ref，绘制前测量才考虑 useLayoutEffect。', 5, '更新后 DOM 绘制 测量'],
  ['mounted / unmounted', '建立与清理同步', 'useEffect(() => connect(room), [room])', 'connect 要返回断开函数。依赖变化也会先清理上一次连接。', 5, '生命周期 onMounted onUnmounted beforeUnmount 卸载'],
  ['composable', '自定义 Hook', 'const reply = useReply(room)', '在组件或自定义 Hook 顶层调用。复用逻辑时，每次调用的局部状态依然独立。', 5, '组合式函数 VueUse react-use ahooks useXxx 复用'],
  ['provide / inject', 'Context', 'const shop = useContext(ShopContext)', '从最近的提供者读取值。Context 负责跨层传递，状态仍要找到维护它的组件。', 4, '跨层 依赖注入 共享'],
  ['Pinia / Vuex', '状态提升与 store', 'const [state, dispatch] = useReducer(reducer, initial)', '先找共同父组件。更新复杂用 reducer，跨层配 Context，确需独立 store 再看 Zustand 或 Redux Toolkit。', 7, '状态管理 全局状态 store', '管理数据'],
  ['Vue Router', 'React Router', 'const { id } = useParams()', '让会话 ID 进入路由，刷新和浏览器后退都能找到原会话。', 7, '路由 导航 url', '写业务页面'],
  ['Nuxt', 'Next.js', "'use client'", '在使用 App Router 的项目中，先找在哪个文件声明客户端边界，再找服务端调用模型的代码。', 7, 'SSR SSG 全栈 服务端 渲染', '做 Agent'],
  ['流式对话', 'AI SDK · useChat', 'const { messages, status, sendMessage, stop } = useChat()', '输入草稿留在组件中，按消息的 parts 显示文字与工具。先分清 SDK 与组件各管什么。', 6, 'Agent 聊天 AI 流式回复 停止生成 工具调用'],
  ['请求与缓存', 'TanStack Query', 'useQuery({ queryKey: ["history", id], queryFn: load })', '用查询键区分会话历史。避免与正在生成的回复重复维护同一份状态。', 7, '服务端数据 SWR 异步 数据请求', '管理数据'],
]

const normalize = (text: string) => text.toLowerCase().replace(/[\s._-]/g, '')

function search(query: string) {
  const keyword = query.trim().replace(/^(?:vue(?:\s*3)?|react)\s+/i, '')
  const term = normalize(keyword.replace(/^<|>$|\(\)$/g, ''))
  if (!term) return entries
  // Prefer direct matches over incidental mentions in examples (e.g. key in a list).
  const results = entries.map(entry => {
    const [vue, react, code, note, , aliases] = entry
    const names = [vue, react, ...aliases.split(' ')].map(normalize)
    const rank = names.includes(term) ? 0
      : names.some(name => name.includes(term)) ? 1
      : [code, note].some(text => normalize(text).includes(term)) ? 2 : -1
    return { entry, rank }
  })
  return results.filter(({ rank }) => rank >= 0).sort((a, b) => a.rank - b.rank).map(({ entry }) => entry)
}

export function Lookup({ close }: { close: (jump: boolean, track?: Track) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const matches = search(query)
  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    panel.querySelector('input')?.focus()
    return () => panel.close()
  }, [])
  function dismiss() {
    dialog.current?.close()
    close(false)
  }
  return <dialog ref={dialog} className="rv-lookup" aria-label="Vue 与 React 速查" data-knowledge-exclude=""
    onKeyDown={e => {
      if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
        e.preventDefault()
        dismiss()
      }
    }}
    onCancel={dismiss} onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
    <div>
      <div className="rv-lookup-top">
        <div className="rv-row"><strong>Vue 与 React 速查</strong>
          <button aria-label="关闭速查" onClick={dismiss}><X size={18}/></button>
        </div>
        <input aria-label="查 Vue 或 React 关键词" type="search" placeholder="试试 computed、useRef、丢字…" value={query}
          onChange={e => { setQuery(e.target.value); e.currentTarget.closest('dialog')?.scrollTo(0, 0) }} />
        <div className="rv-options">{['v-model', 'computed', 'watch', 'Pinia'].map(word =>
          <button key={word} aria-pressed={word === query} onClick={() => {
            setQuery(word === query ? '' : word)
            dialog.current?.scrollTo(0, 0)
          }}>{word}</button>)}</div>
        <small role="status">{matches.length ? '找到 ' + matches.length + ' 组写法' : '没找到，换个词试试。下方是全部写法。'}</small>
      </div>
      {(matches.length ? matches : entries).map(([vue, react, code, note, chapter, , track]) =>
        <div key={vue} className="rv-match">
          <a href={'#heading-' + chapter} onClick={e => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            dialog.current?.close()
            close(true, track)
            const target = document.getElementById('heading-' + chapter)
            if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }) }
          }}>
            <b>{vue}</b> → <strong>{react}</strong>
            <span>{chapter === 7 ? '看生态' : '第 ' + chapter + ' 章'}<ArrowUpRight size={15}/></span>
          </a>
          <code>{code}</code>
          {note}
        </div>)}
    </div>
  </dialog>
}
