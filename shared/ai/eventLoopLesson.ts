import { z } from 'zod'

export const eventLoopPath = '/posts/js_core/event_loop/'
export const eventLoopExercises = {
  order: { anchor: 'heading-8', hint: '先找出当前脚本里会立即执行的两次输出，再看登记好的回调。', focus: '同步脚本、Promise 反应、queueMicrotask 和定时器' },
  nested: { anchor: 'heading-8', hint: 'C 执行时检查一下，D 是否已经排进微任务队列？', focus: '微任务追加到队尾，以及检查点会继续处理排队的微任务' },
  paint: { anchor: 'heading-14', hint: 'await 后面的代码会在哪一步继续？试着在时间线上标出浏览器更新画面的机会。', focus: '已兑现 Promise 的 await 续体、DOM 更新与渲染机会' },
} as const

export const eventLoopExerciseSchema = z.enum(['order', 'nested', 'paint'])
export const eventLoopActionSchema = z.enum(['hint', 'feedback'])
export type EventLoopExercise = z.infer<typeof eventLoopExerciseSchema>
export type EventLoopAction = z.infer<typeof eventLoopActionSchema>
