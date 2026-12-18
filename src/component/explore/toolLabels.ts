import type { ToolName } from '../../lib/ai/toolTrace'

export const reasons = { offline: '生成服务未开启', quota: '可用额度不足', timeout: '模型回复超时', provider: '生成服务暂时不可用' }

export const tools = {
  exploreSite: ['站点探索', 'topic · action', '探索卡片，点击后才打开'],
  recommendArticles: ['文章推荐', 'query', '站内来源卡片'],
  showResumeSection: ['公开简历', 'section', '简历卡片'],
  unknown: ['未识别工具', '未知', '无法匹配站内卡片'],
} satisfies Record<ToolName | 'unknown', string[]>
export const phases = {
  start: '开始接收参数', input: '参数就绪', invalid: '参数错误', failed: '工具执行失败',
  denied: '执行被拒绝', mismatch: '结果格式不符', result: '结果校验通过',
}
