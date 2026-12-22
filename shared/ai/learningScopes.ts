// Scope belongs to a public question–task pairing. The same task can play a different
// role for another question. URLs, scores and learner-specific bindings live elsewhere.
export type LearningScope = {
  role: '主实作' | '辅助实作'
  task: string
  quiz: string
  check?: { title: string; anchor?: string }
}

function main(task: string, quiz: string, title?: string, anchor?: string): LearningScope {
  return { role: '主实作', task, quiz, check: title ? { title, anchor } : undefined }
}

function support(task: string, quiz: string, title: string, anchor?: string): LearningScope {
  return { role: '辅助实作', task, quiz, check: { title, anchor } }
}

const scopes = new Map<string, LearningScope>([
  ['day1-headers', support('收发消息', '请求头的作用', '逐项解释脱敏请求中的两个请求头')],
  ['day1-messages', support('接续上轮对话', '消息结构', '核对实际请求中的角色与顺序')],
  ['day1-usage', support('接续上轮对话', '用量统计', '按请求核对输入和输出用量')],
  ['day1-finish', support('拼接气泡', '模型停止原因', '对照模型停止原因、流结束和保存回执')],
  ['day1-history', main('接续上轮对话', '多轮历史')],
  ['rag-first-failure', main('定位首处偏差', '入模证据')],
  ['rag-score-boundary', support('按名次融合与回退', '阈值误筛', '改变分数阈值，比较漏掉的依据与保留的干扰段', 'threshold-check')],
  ['rag-frozen-ranking', main('融合与回退', '同池重排')],
  ['llm-resume-proof', main('核实字段依据', '简历入库')],
  ['llm-review-control', support('核实抽取字段', '审查误报', '固定代码，对照四版建议的误报和漏报', 'review-check')],
  ['stream-frame-tail', main('补齐末帧', '显示缺失')],
  ['stream-history-cost', support('断流后的追问', '历史与费用', '逐次核对重试用量和下一轮历史', 'cost')],
  ['sdk-text-stream', support('补齐显示末帧', '消息流协议', '错接普通文本流，对照服务端输出与 UI 消息', 'protocol-check')],
  ['sdk-tool-truth', main('核对抽题参数', '工具返回范围')],
  ['coach-grade-proof', main('校验等级与算分', '评分依据')],
  ['coach-followup-parent', main('核对补答归属', '父回答与版本')],
  ['coach-expiry', main('检查撤回和到期', '跨会话偏好')],
  ['react-line-identity', support('按等级算分', '列表身份', '编辑备注后交换两行，对比下标和稳定 ID', 'identity-check')],
  ['rag-citation-version', main('定位原版引用', '换版与撤权', '删除后复查历史、直达与缓存', 'removal')],
  ['rag-rewrite-scope', main('校验查询范围', '改写漂移', '分别触发入口和重操作限额', 'limits')],
  ['rag-group-recall', main('计算组覆盖', '必要证据齐全率', '检查评分依据是否提前进入生成链', 'gold')],
  ['rag-exception-loop', main('决定是否补查', '例外条件')],
  ['rag-encoder-cutover', support('计算组覆盖', '编码器切换', '回切索引后对比候选编号和次序', 'migration')],
  ['rag-graph-displacement', support('决定是否补查', '图候选退化', '追踪图扩展前后被挤出的必要证据', 'graph')],
  ['agent-loop-receipt', main('调用守卫', '回执配对', '改变回执与预算，检查循环何时停止', 'loop-check')],
  ['agent-page-gap', main('判断读取状态', '缺页与缺证', '核对目标范围、跳转与重试', 'access-check')],
  ['agent-resume-gate', main('恢复待批任务', '取消与迟到结果', '交换两个执行者的接管和提交顺序', 'checkpoint-check')],
  ['agent-source-claim', main('校验候选数量', '引用范围', '比较回放和新任务的实际调用次数', 'replay-check')],
  ['agent-review-change', support('核对单条计数', '复核收益', '对照原稿、修订与原句，检查是否引入新错', 'revision-check')],
  ['agent-host-boundary', support('拦截重复调用', '宿主职责', '区分 Skill 选择、协议输出与宿主授权', 'host-check')],
  ['python-import-boundary', support('校验响应', '导入副作用', '分开检查导入、取消后的提交和资源清理', 'async-check')],
  ['rag-draft-scope', main('核对两份规定', '材料适用范围', '同一工具换适配器，对照错误、取消和提交', 'adapter-check')],
  ['stream-terminal-proof', main('判断流终态', '历史提交', '断流后重试，核对旧片段和新请求', 'recovery-check')],
  ['attention-visible-row', main('计算可见权重', '遮挡与归一化')],
  ['decoder-next-position', support('计算可见权重', '逐步生成', '按推理阶段核对哪些键值可以复用', 'decode-check')],
  ['prefill-prefix-control', support('判断流终态', '前缀复用', '固定长度，改变前缀并对比首段正文时间', 'timing-check')],
  ['design-regional-kb', support('核对两份规定', '跨区政策', '改变市场和订单日期，检查权限与适用版本', 'region-check')],
  ['design-ticket-replay', main('核销审批凭证', '超时与重试')],
  ['frontend-switch-request', support('按请求编号过滤事件', '同名会话切换', '切回原会话，投递第一轮迟到的片段和终态', 'generation-check')],
])

export function learningScope(contentId: string) {
  return scopes.get(contentId)
}
