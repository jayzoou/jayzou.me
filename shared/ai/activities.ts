// Only audited, already rendered lessons may supply a chat action.
export const activities = [
  { id: 'likes', path: '/posts/js_core/', anchor: 'heading-9', capability: '对比两篇文章的点赞计数器',
    sections: ['heading-3', 'heading-9'], terms: '点赞 按钮 数字 计数器 计数 count' },
  { id: 'loop', path: '/posts/js_core/', anchor: 'heading-15', capability: '切换 var 和 let 观察循环变量',
    sections: ['heading-15'], terms: '循环 打印 var let' },
] as const
