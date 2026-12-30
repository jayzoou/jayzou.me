// A public digest of the frozen local comparison. Never import the benchmark prompts into the site.
export const crossScores = [
  ['答全题数', '单次检索', '固定分解', '按需补查'],
  ['已知两方（3 题）', '1', '3', '3'],
  ['有无原文对照（2 题）', '0', '0', '1'],
  ['保留题（5 题）', '0', '0', '3'],
  ['合计（10 题）', '1', '3', '7'],
]

export const crossFacts = {
  sample: {
    anchor: 'aju-cross-sample', label: '样本与计分',
    quote: '历史实验，题集版本 0d4371fa9d。3 题能直接比较，7 题用模拟条款测试交叉引用。先对同一条款保留、撤去原文各测一次，另有 5 道预先留出的保留题。共 7 题有答案。原句齐全、对象和值都正确才算答全，缺资料时停下来不计答全。',
  },
  method: {
    anchor: 'aju-cross-method', label: '三种做法',
    quote: '有的约定只说按另一份规范的例外执行，没写具体数值。单次检索只读首段。固定分解分别核对已知的两方。按需补查在固定分解之后，遇到原文明确指向另一条规定时，允许模型决定是否再查一次。每题每组跑一次。补查限时 5 秒，最多一次决策、一次额外读取。',
  },
  result: {
    anchor: 'aju-cross-result', label: '答全题数',
    quote: '本机 Qwen3.5-35B-A3B 8bit 关闭思考，温度为 0。10 题中，单次检索答全 1 题，固定分解 3 题，按需补查 7 题。多出的 4 题都找到了原先缺的条款。单看 5 道保留题，三组分别答全 0、0、3 题。',
  },
  replay: {
    anchor: 'aju-cross-replay', label: '替身回放',
    quote: '7 次决策，模型每次都选查找。换成始终返回 lookup 的替身，同一批 10 题的回答、新增原文、查找次数和停止原因逐题相同。回放没有增加独立样本，也不能用来估算线上节省。',
  },
  timeout: {
    anchor: 'aju-cross-timeout', label: '失败配置',
    quote: '同机换用 Qwen2.5-32B-Instruct 8bit。修复超时后的并发名额释放问题后重跑，7 次决策全部超时，均未开始读取。没有收到最终用量，不能当成零消耗。',
  },
  policy: {
    anchor: 'aju-cross-policy', label: '当前默认值',
    quote: '本站代码中，AI_CROSS_REFERENCE 默认关闭。已有两方依据的固定比较照常可用。沿引用查找补齐了依据，这组题还没显示让模型做判断有额外收益。默认值不能证明线上部署的实际开关状态。',
  },
}

export const crossAnchors = Object.values(crossFacts).map(item => item.anchor)
