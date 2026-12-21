export const sourceTitle = '<Heading3 id="heading-9">两只猫，各自计数</Heading3>'
export const questions = [
  { label: '一起变', preview: ['共用', '一个', '数字'], text: '为什么两个点赞按钮的数字会一起变？', section: 3, heading: '计数器里的闭包',
    quote: '两个点赞按钮都读写同一个 count', hint: '把变量放在函数外面，两只猫就共用一个数字。' },
  { label: '各自计数', preview: ['两个', '独立', '计数器'], text: '为什么两只猫可以各自计数？', section: 9, heading: '两只猫，各自计数',
    quote: '代码相同，创建的却是两份变量', hint: '两次调用 createCounter()，两个闭包分别记住自己的 count。' },
  { label: '赞跑错了', preview: ['先保存', '点赞对象'], text: '给阿橘点赞，为什么芝麻也加了一赞？', section: 23, heading: '给阿橘点赞，怎么加到了芝麻身上？',
    quote: '等回复的工夫，浏览器还能处理你的划屏，把 current 换成芝麻', hint: '等待期间换了猫。发请求前先保存点赞对象，回调里就找得到它。' },
]

export const sourceUrl = (path: string) => 'https://github.com/jayzoou/jayzou.me/blob/main/' + path
