import {transferUnits} from '../transferPaths'
import {blind} from '../foundation'
import type {Exercise} from './foundationTasks'

function cases(base:object,list:[string,object,string,string][]) {
  return list.map(([name,patch,expected,reason])=>({name,trace:{...base,...patch},expected,reason}))
}
const handoff=(part:string)=>[
  '迁移项目。用独立目录和本地模拟材料，禁止访问个人库或调用外部模型。检查模式只评阅，骨架模式留下空函数，完整实现时保留初稿。',
  part,'在 Node 和 Python 中分别跑同一组输入，保存逐条输出、首处分歧及修复前后的测试命令。'
].join('\n')
export const transferConfigs:Exercise[]=[
  {slug:'transfer-client',heading:'Python · 响应能交付吗？',fn:'classifyReply',title:'响应校验函数',
   path:transferUnits[0].path,practice:blind('python-import-boundary'),
   intro:'实现 classifyReply。将脚本里的异常分支搬到接口侧。',contract:["先看 timeout，再看 HTTP 状态。只有 200 到 299 继续。","text 必须是去空白后非空的字符串。最后核对 finish 需要严格等于 stop。","返回首个失败原因，全部通过才给 ok。"],labels:{"timeout":"超时","http":"请求失败","empty":"无正文","partial":"未结束","ok":"可交付"},
   tests:cases({"timeout":false,"status":200,"text":"10%","finish":"stop"},[
     ["成功",{},"ok","正文完整。"],
     ["超时",{"timeout":true,"status":0},"timeout","没有有效响应。"],
     ["限流",{"status":429},"http","错误说明也可能有正文。"],
     ["重定向",{"status":302},"http","不自动跟随。"],
     ["下界",{"status":199},"http","还没到 200。"],
     ["上界",{"status":299},"ok","仍在范围内。"],
     ["空白",{"text":"  "},"empty","先去空格。"],
     ["错误类型",{"text":10},"empty","不隐式转换。"],
     ["空内容",{"text":null,"finish":"length"},"empty","先查正文。"],
     ["到上限",{"finish":"length"},"partial","保留片段。"],
     ["缺结束码",{"finish":null},"partial","不能默认成功。"]
   ]),
   starter:"function classifyReply(x) {\n  return 'ok'\n}",
   solution:`function classifyReply({timeout,status,text,finish}) {
  if (timeout) return 'timeout'
  if (status < 200 || status >= 300) return 'http'
  if (typeof text !== 'string' || !text.trim()) return 'empty'
  return finish === 'stop' ? 'ok' : 'partial'
}`,
   handoff:handoff('响应校验。给导入阶段安装零请求断言，用假传输层模拟超时。')},
  {slug:'transfer-source',heading:'Python · 适用对象对吗？',fn:'verifyScope',title:'例外条款函数',
   path:transferUnits[1].path,practice:blind('rag-draft-scope'),
   intro:'实现 verifyScope。给定已授权的两份大促采样规定，核对模型选的依据与数字。',contract:["只支持 shop 和 desk。scope 不明确先返回 ask。","shop 需要 A（100），desk 需要 B（10）。材料 hits 不含对应编号就返回 missing。","接着按顺序核对引用 cite 和数字 rate，不做类型转换。"],labels:{"ask":"追问","missing":"缺依据","cite":"引错","rate":"数字错误","ok":"通过"},
   tests:cases({"scope":"desk","hits":["A","B"],"cite":"B","rate":10},[
     ["例外",{},"ok","客服固定 10%。"],
     ["沿用普通规则",{"rate":100},"rate","客服不跟大促调整。"],
     ["数字对但引用错",{"cite":"A"},"cite","查适用范围。"],
     ["缺例外",{"hits":["A"]},"missing","不能用常规规定代替。"],
     ["都没找到",{"hits":[]},"missing","空集。"],
     ["不明确",{"scope":""},"ask","先问使用场景。"],
     ["未知场景",{"scope":"web","hits":[]},"ask","先确定对象。"],
     ["商城",{"scope":"shop","cite":"A","rate":100},"ok","适用 A。"],
     ["用错例外",{"scope":"shop"},"cite","先验证来源。"],
     ["字符串",{"rate":"10"},"rate","契约要数字。"],
     ["顺序反转",{"hits":["B","A"]},"ok","按编号查。"]
   ]),
   starter:"function verifyScope(x) {\n  return 'ok'\n}",
   solution:`function verifyScope({scope,hits,cite,rate}) {
  if (!['shop','desk'].includes(scope)) return 'ask'
  const id = scope === 'desk' ? 'B' : 'A'
  if (!hits.includes(id)) return 'missing'
  if (cite !== id) return 'cite'
  return rate === (id === 'B' ? 10 : 100) ? 'ok' : 'rate'
}`,
   handoff:handoff('例外条款。用两份有例外条款的模拟政策分别展示取回、发出和答复。')},
  {slug:'transfer-stream',heading:'FastAPI · 半句话能进历史吗？',fn:'settle',title:'结束事件函数',
   path:transferUnits[2].path,practice:blind('stream-terminal-proof'),
   intro:'实现 settle。读取一段按到达顺序排列的事件，先排除旧请求。',contract:["只接受形如 当前编号:事件 的字符串。delta、source 不结束。","第一个 done、error、cancel 分别返回 commit、failed、cancelled。其余事件忽略。","没有终态时，eof 为真返回 broken，否则 waiting。"],labels:{"commit":"提交","failed":"失败","cancelled":"已取消","broken":"中断","waiting":"等待"},
   tests:cases({"id":"B","events":["B:delta","B:done"],"eof":true},[
     ["完整",{},"commit","收到了结束。"],
     ["只有正文",{"events":["B:delta"]},"broken","EOF 缺终态。"],
     ["仍在读",{"events":[],"eof":false},"waiting","连接未关。"],
     ["迟到",{"events":["A:done"]},"broken","旧请求。"],
     ["取消",{"events":["B:cancel","B:done"]},"cancelled","先取消。"],
     ["出错",{"events":["B:error","B:done"]},"failed","先报错。"],
     ["完成后报错",{"events":["B:done","B:error"]},"commit","终态已定。"],
     ["尚未断开",{"eof":false},"commit","已收到 done。"],
     ["新编号",{"id":"A"},"broken","没有 A。"],
     ["相似编号",{"events":["BB:done"]},"broken","精确匹配。"],
     ["重连",{"events":["B:source","A:cancel","B:delta"],"eof":false},"waiting","只有旧轮取消。"]
   ]),
   starter:"function settle(x) {\n  return 'commit'\n}",
   solution:`function settle({id,events,eof}) {
  for (const e of events) {
    if (e === id + ':done') return 'commit'
    if (e === id + ':error') return 'failed'
    if (e === id + ':cancel') return 'cancelled'
  }
  return eof ? 'broken' : 'waiting'
}`,
   handoff:handoff('结束事件。实现可取消的 SSE 模拟接口，演示中途断开与旧请求迟到，展示收到的结束事件。')},
  {slug:'transfer-mask',heading:'注意力 · 分母里有谁？',fn:'weight',title:'注意力权重函数',
   path:transferUnits[3].path,practice:blind('attention-visible-row'),
   intro:'实现 weight。计算第一列的权重，返回千分数的整数字符串。',contract:["scores 是原始点积，visible 为等长布尔数组，d 为正整数。无可见位置返回 none。","只对可见列除以 √d，用减去可见最大值的方式计算 softmax。","只返回第一列，乘 1000 再四舍五入并转字符串。第一列被遮挡时为 0。"],labels:{"none":"空行"},
   tests:cases({"scores":[1,2,3],"visible":[true,true,false],"d":2},[
     ["第二行",{},"330","差距是 1/√2。"],
     ["不缩放",{"d":1},"269","分布更尖。"],
     ["等分",{"scores":[2,2,3]},"500","两列相同。"],
     ["挡住第一列",{"visible":[false,true,true]},"0","分子为零。"],
     ["只留第一列",{"visible":[true,false,false]},"1000","全部权重。"],
     ["全遮挡",{"visible":[false,false,false]},"none","无分布。"],
     ["超大分数",{"scores":[2001,2002,9000]},"330","先减最大值。"],
     ["负数",{"scores":[-1,-2,0]},"670","更接近零的较大。"],
     ["键宽四",{"d":4},"378","差距减半。"],
     ["三列等分",{"scores":[1,1,1],"visible":[true,true,true]},"333","只对最终值取整。"],
     ["单列",{"scores":[0],"visible":[true]},"1000","分母等于分子。"]
   ]),
   starter:"function weight(x) {\n  return '500'\n}",
   solution:`function weight({scores,visible,d}) {
  if (!visible.some(Boolean)) return 'none'
  const scaled = scores.map((s,i) => visible[i] ? s / Math.sqrt(d) : -Infinity)
  const max = Math.max(...scaled)
  const terms = scaled.map(s => Math.exp(s - max))
  return String(Math.round(1000 * terms[0] / terms.reduce((a,b) => a+b, 0)))
}`,
   handoff:handoff('注意力权重。在 NumPy 计算注意力权重与加权后的向量。改变键宽，给全遮挡行明确错误。')},
  {slug:'transfer-ticket',heading:'系统设计 · 第二次点击',fn:'redeem',title:'审批凭证函数',
   path:transferUnits[7].path,practice:blind('design-ticket-replay'),
   intro:'实现 redeem。只判断事务中下一步该做什么，不执行真实操作。',contract:["同一租户和业务键，先核对 canAct。没有权限返回 deny。","已有记录 state 不为 new 时，核对原内容 saved 和当前版本 rev，不同返回 conflict。相同则 done 返回 replay，pending 或 unknown 返回 check。","新操作需 approved 等于 rev 才能 reserve，否则 approve。版本均为正整数，未批准为 null。"],labels:{"deny":"禁止","conflict":"冲突","replay":"返回回执","check":"查结果","approve":"重新审批","reserve":"占位"},
   tests:cases({"canAct":true,"state":"new","saved":null,"rev":2,"approved":2},[
     ["首次",{},"reserve","原子占位。"],
     ["未审批",{"approved":null},"approve","需要凭证。"],
     ["改金额",{"rev":3},"approve","内容已变。"],
     ["无权",{"canAct":false},"deny","权限优先。"],
     ["成功重放",{"state":"done","saved":2},"replay","返回已有回执。"],
     ["同时提交",{"state":"pending","saved":2},"check","已有在途事务。"],
     ["超时",{"state":"unknown","saved":2},"check","下游可能已执行。"],
     ["改参数",{"state":"done","saved":1},"conflict","旧键异参。"],
     ["超时后改参数",{"state":"unknown","saved":1},"conflict","先处理冲突。"],
     ["权限已撤",{"state":"done","saved":2,"canAct":false},"deny","不能看旧回执。"],
     ["之前已执行",{"state":"done","saved":2,"approved":null},"replay","已完成无需二次执行。"]
   ]),
   starter:"function redeem(x) {\n  return 'reserve'\n}",
   solution:`function redeem({canAct,state,saved,rev,approved}) {
  if (!canAct) return 'deny'
  if (state !== 'new') {
    if (saved !== rev) return 'conflict'
    return state === 'done' ? 'replay' : 'check'
  }
  return approved === rev ? 'reserve' : 'approve'
}`,
   handoff:handoff('审批凭证。用本地 SQLite 唯一约束保存业务键和审批凭证。模拟两次并发、超时和改金额，核对执行次数。')},
]
