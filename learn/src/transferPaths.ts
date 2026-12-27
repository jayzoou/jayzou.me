export const transferUnits = [
  { group: 'python-lab', id: 'client', path: '/courses/python-lab/client/',title:'导入脚本，为什么就发了一次请求？'},
  { group: 'python-lab', id: 'tools', path: '/courses/python-lab/tools/',title:'原文写了 10%，为什么回答 100%？'},
  { group: 'python-lab', id: 'stream', path: '/courses/python-lab/stream/',title:'收到 200，回答就完整了吗？'},
  { group: 'attention-lab', id: 'mask', path: '/courses/attention-lab/mask/',title:'第二个词能看见谁？'},
  { group: 'attention-lab', id: 'generate', path: '/courses/attention-lab/generate/',title:'给定一整行，为什么还要逐个生成？'},
  { group: 'attention-lab', id: 'latency', path: '/courses/attention-lab/latency/',title:'多了 2,448 个 token，第一段要等多久？'},
  { group: 'interview-lab', id: 'region', path: '/courses/interview-lab/region/',title:'退货规则，应该查哪一天的版本？'},
  { group: 'interview-lab', id: 'ticket', path: '/courses/interview-lab/ticket/',title:'工单已批准，超时后还能再点吗？'},
  { group: 'interview-lab', id: 'rounds', path: '/courses/interview-lab/rounds/',title:'四区模拟面试'},
]
export const transferQuestions = {
  'python-import-boundary':{...transferUnits[0], lab:'/projects/?lesson=transfer-client', action:'校验模型响应'},
  'rag-draft-scope':{...transferUnits[1], lab:'/projects/?lesson=transfer-source', action:'比对两条规定'},
  'stream-terminal-proof':{...transferUnits[2], lab:'/projects/?lesson=transfer-stream', action:'判断如何结束'},
  'attention-visible-row':{...transferUnits[3], lab:'/projects/?lesson=transfer-mask', action:'算出第一个位置的权重'},
  'decoder-next-position':{...transferUnits[4], lab:'/projects/?lesson=transfer-mask', action:'换一行可见位置'},
  'prefill-prefix-control':{...transferUnits[5], lab:'/projects/?lesson=transfer-stream', action:'检查流式完成事件'},
  'design-regional-kb':{...transferUnits[6], lab:'/projects/?lesson=transfer-source', action:'核对适用条件'},
  'design-ticket-replay':{...transferUnits[7], lab:'/projects/?lesson=transfer-ticket', action:'核销审批凭证'},
  'frontend-switch-request':{...transferUnits[8], lab:'/projects/?lesson=transfer-stream', action:'拦住迟到片段'},
}
