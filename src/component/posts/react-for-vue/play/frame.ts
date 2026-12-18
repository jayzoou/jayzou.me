// Standalone entry for sandboxed srcdoc only. Never import this module into the blog.
import * as React from 'react'
import { createRoot } from 'react-dom/client'

function launch(event: MessageEvent<unknown>) {
  const port = event.ports[0]
  if (event.source !== parent || typeof event.data !== 'string' || !port) return
  window.removeEventListener('message', launch)
  const send = (type: string, text = '') => port.postMessage({ type, text: text.slice(0, 400) })
  let failed = false
  function fail(error: unknown) {
    if (failed) return
    failed = true
    const message = error instanceof Error ? error.message : String(error)
    send('error', message.includes('error #301') ? '渲染次数过多。检查是否在渲染期间直接调用了 setState。' : message)
  }
  window.addEventListener('error', e => { e.preventDefault(); fail(e.error || e.message) })
  window.addEventListener('unhandledrejection', e => { e.preventDefault(); fail(e.reason) })
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) {
      event.preventDefault()
      send('escape')
    }
  })
  // Do not navigate when a learner forgets preventDefault in a form.
  window.addEventListener('submit', e => e.preventDefault())
  window.addEventListener('click', e => {
    if (e.target instanceof Element && e.target.closest('a')) e.preventDefault()
  })
  function format(value: unknown) {
    if (typeof value !== 'object') return String(value)
    try { return JSON.stringify(value) ?? String(value) } catch { return '[对象]' }
  }
  let messages = 0
  console.log = (...args: unknown[]) => {
    if (++messages <= 100) send('log', args.map(format).join(' '))
  }
  let iterations = 0
  const checkLoop = () => {
    if (++iterations > 50000) throw new Error('循环次数过多。检查循环的退出条件后重新运行。')
  }
  const requireReact = (name: string) => {
    if (name === 'react') return React
    throw new Error('练习只提供 react，无法导入 ' + name + '。')
  }
  function render(App: React.ElementType) {
    if (!App) throw new Error('找不到组件。请定义 function App() 或默认导出一个组件。')
    const root = createRoot(document.getElementById('root')!, { onUncaughtError: fail })
    function Preview() {
      // A just-created frame can have React nodes before it can receive a tap.
      // Let the browser present the first render before announcing readiness.
      React.useEffect(() => {
        let frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => { if (!failed) send('ready') })
        })
        return () => cancelAnimationFrame(frame)
      }, [])
      return React.createElement(App)
    }
    root.render(React.createElement(Preview))
  }
  // Text goes into a script node, never into the surrounding HTML parser.
  Object.assign(window, { React, __checkLoop: checkLoop, __requireReact: requireReact, __render: render })
  const script = document.createElement('script')
  script.textContent = '__render((function (exports, require) {\n' + event.data +
    '\nreturn exports.default ?? (typeof App === "undefined" ? null : App)\n})({}, __requireReact))'
  document.body.append(script)
}

window.addEventListener('message', launch)
