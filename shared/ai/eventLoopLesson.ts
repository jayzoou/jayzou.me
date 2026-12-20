export const eventLoopPath = '/posts/js_core/'
export const eventLoopExerciseIds = ['order', 'nested', 'paint'] as const
export const eventLoopActions = ['hint', 'feedback'] as const
export type EventLoopExercise = typeof eventLoopExerciseIds[number]
export type EventLoopAction = typeof eventLoopActions[number]

export const eventLoopExercises = {
  order: { anchor: 'heading-8', hint: '先找出当前脚本里会立即执行的两次输出，再看登记好的回调。', focus: '同步脚本、Promise 反应、queueMicrotask 和定时器' },
  nested: { anchor: 'heading-8', hint: 'C 执行时检查一下，D 是否已经排进微任务队列？', focus: '微任务追加到队尾，以及检查点会继续处理排队的微任务' },
  paint: { anchor: 'heading-14', hint: '填名字的回调什么时候执行？再找找浏览器更新画面的机会。', focus: '等待已兑现 Promise 后的执行顺序、DOM 更新与渲染机会' },
} as const satisfies Record<EventLoopExercise, { anchor: string; hint: string; focus: string }>
