import { useState } from 'react'
import { CircleCheck, CircleX, RotateCcw } from 'lucide-react'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import x from './Examples.module.css'

const tasks = [
  { id: 'check', name: '文章链接', ok: '#heading-9 · 两只猫，各自计数', error: '#heading-999 · 找不到标题', change: '改编号' },
  { id: 'budget', name: '共享脚本', ok: '104 / 150 KiB gzip · 按需加载', error: '164 / 150 KiB gzip · 超出 14 KiB', change: '引入 60 KiB' },
  { id: 'playwright', name: '点击测试', ok: '点击点赞 → 收到 1 赞', error: '点击点赞 → 仍为 0 赞', change: '停用脚本' },
  { id: 'deploy', name: '发布包', ok: '网页 a7d931 · 知识 a7d931', error: '网页 a7d931 · 知识 b302ef', change: '换旧快照' },
]

export default function Checks(props: ExampleProps) {
  const { choose } = props
  const [errors, set] = useState<string[]>([])
  return <Scene {...props} hint="点一项制造故障，再点一次修复" controls={
    <button className={s.action} type="button" disabled={!errors.length} onClick={() => set([])}><RotateCcw size={16}/>恢复全部检查</button>}>
    <div className={s.mast}><strong>发布演练</strong><span>示例数据</span></div>
    <div className={x.body}>
      <div className={x.gate} role="status" data-ok={!errors.length}>
        <strong>{errors.length ? '暂停发布' : '可以发布'}</strong>
        <span>{tasks.length - errors.length} / {tasks.length} 项通过</span>
      </div>
      {tasks.map(task => {
        const failed = errors.includes(task.id)
        return <button key={task.id} className={x.task} data-ok={!failed} {...pin(task.id, props)} onClick={() => {
          choose(task.id)
          set(failed ? errors.filter(key => key !== task.id) : [...errors, task.id])
        }}>
          {failed ? <CircleX size={19}/> : <CircleCheck size={19}/>}
          <span>{task.name}<code>{failed ? task.error : task.ok}</code></span>
          <small>{failed ? '修复' : task.change}</small>
        </button>
      })}
    </div>
  </Scene>
}
