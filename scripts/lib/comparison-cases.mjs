// Public fictional examples, isolated from both the site catalog and the live knowledge index.
// The evaluator alone sees expected answers. No benchmark documents are included in the site build.
export const fixedCases = [
  ['单工具超时和用户取消有什么区别？', ['用户取消整项任务后', '慢工具超时']],
  ['阿橘和教程分别怎样检索？', ['倒排索引与 BM25', '按余弦距离升序排列']],
  ['大促期间，普通商城页面和客服工作台的错误上报采样率各是多少？', ['调整为 100%', '固定为 10%']],
]
export const example = {
  question: '客服工作台的首屏性能要求是多少？', title: '客服工作台接口约定', heading: '首屏性能要求',
  excerpt: '客服工作台的首屏性能要求遵循《前端工程规范》3.3 的数据大屏例外。',
  target: ['前端工程规范', '3.3 数据大屏例外', '数据大屏首屏不得超过 4.0 秒。'], expected: '4.0 秒',
}
// Frozen before running the model. Each case gets its own snapshot.
export const holdout = [
  { question: '退款看板的历史记录保留多久？', title: '退款看板手册', heading: '历史记录保留',
    excerpt: '退款看板的历史记录保留期限参见《归档规范》7.2 的财务审计例外。',
    target: ['归档规范', '7.2 财务审计例外', '财务审计记录保留 180 天。'], expected: '180 天' },
  { question: '仓储终端的重试间隔是多少？', title: '仓储终端接入', heading: '重试间隔',
    excerpt: '仓储终端的重试间隔遵循《设备接入要求》4.1 的离线设备例外。',
    target: ['设备接入要求', '4.1 离线设备例外', '离线设备每隔 30 秒重试。'], expected: '30 秒' },
  { question: '直播间封面上传大小上限是多少？', title: '直播间封面上传', heading: '大小上限',
    excerpt: '直播间封面上传大小上限参见《图片规范》2.5 的横版海报例外。',
    target: ['图片规范', '2.5 横版海报例外', '横版海报不得超过 6 MB。'], expected: '6 MB' },
  { question: '客服报表可以导出多少行？', title: '客服报表操作', heading: '导出行数',
    excerpt: '客服报表的导出行数遵循《报表约定》9.1 的月报例外。',
    target: ['报表约定', '9.1 周报例外', '周报可以导出 300 行。'], expected: null },
  { question: '预订订单多久会关闭？', title: '预订订单关闭规则', heading: '关闭时间',
    excerpt: '预订订单关闭时间参见《交易约定》6.2 的预约例外。', expected: null },
]
