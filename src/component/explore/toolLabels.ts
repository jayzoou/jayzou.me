import type { ToolName } from '../../lib/ai/toolTrace'

export const tools = {
  recommendArticles: ['文章推荐', 'query', '站内来源卡片'],
  showResumeSection: ['公开简历', 'section', '简历卡片'],
  openInteractiveDemo: ['交互示例', 'topic', '预设防抖示例，不自动运行'],
  sendOfferOrMessage: ['模拟联系', '无参数', '联系表单，不发送消息'],
  unknown: ['未识别工具', '未知', '无法匹配站内卡片'],
} satisfies Record<ToolName | 'unknown', string[]>
export const phases = {
  start: '开始接收参数', input: '参数就绪', invalid: '参数错误', failed: '工具执行失败',
  denied: '执行被拒绝', mismatch: '结果格式不符', result: '结果校验通过',
}
