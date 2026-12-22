import {researchUnits} from '../researchPaths'
import {blind} from '../foundation'
import type {Exercise} from './foundationTasks'

const project=(part:string)=>[
 '在独立目录完成一个调研项目。检查模式只评阅，骨架模式保留空函数。完整实现时先保留失败稿，再跑通给定的十一项验证。',
 '用本机页面和服务端接口串起输入、事件、证据和报告。只用模拟材料，给两个任务分配不同编号，刷新后能按编号找回进度。',
 part,'给出启动命令、一次修复前后的复现步骤和测试结果。禁止访问个人库、发送邮件或调用收费接口。'
].join('\n')
function cases(base:object,list:[string,object,string,string][]){
 return list.map(([name,patch,expected,reason])=>({name,trace:{...base,...patch},expected,reason}))
}
export const researchConfigs:Exercise[]=[
 {slug:'guard-call',heading:'调研 · 还要再调一次吗？',path:researchUnits[0].path,practice:blind('agent-loop-receipt'),fn:'guard',title:'调用检查函数',
 intro:'实现 guard。工具只有两个，无参数。每轮只允许一个在途调用，先处理上一轮未配对的结果。',
 contract:['已用步数 used 达到 limit 就返回 stop。否则，上一轮有 pending 编号而 receipt 尚未匹配，返回 wait。','只允许 readA 和 readB，其他动作返回 deny。done 只记录已经成功的工具名。','已成功的返回 reuse，其余返回 run。输入来自同一任务和同一版资料。'],
 labels:{stop:'停止',wait:'等待回执',deny:'禁止',reuse:'使用已有证据',run:'执行'},
 tests:cases({used:1,limit:4,pending:'c1',receipt:'c1',name:'readB',done:['readA']},[
 ['接着读',{},'run','第一步已收到回执。'],['重复读',{name:'readA'},'reuse','编号换了，材料没变。'],['没配对',{receipt:'c2'},'wait','结果属于别的调用。'],['伪造工具',{name:'write'},'deny','未授权。'],['耗尽',{used:4},'stop','最后一步已用完。'],['超支',{used:5,receipt:null},'stop','先停。'],['缺结果',{receipt:null},'wait','上一轮尚未结束。'],['从头开始',{pending:null,receipt:null,done:[]},'run','没有在途操作。'],['失败后重试',{done:[],name:'readA'},'run','尚未成功且有预算。'],['两个都做完',{done:['readA','readB']},'reuse','B 已有证据。'],['大小写',{name:'ReadA'},'deny','只接受精确名称。']]),
 starter:"function guard(x) {\n  return 'run'\n}",
 solution:`function guard({used,limit,pending,receipt,name,done}) {
  if (used >= limit) return 'stop'
  if (pending && pending !== receipt) return 'wait'
  if (!['readA','readB'].includes(name)) return 'deny'
  return done.includes(name) ? 'reuse' : 'run'
}`,
 handoff:project('实现工具回执时间线。给请求分配编号，模拟一条错配回执和一次重复读，显示它们为何没有触发新调用。')},
 {slug:'reading-state',heading:'调研 · 两页都能引用吗？',path:researchUnits[1].path,practice:blind('agent-page-gap'),fn:'classify',title:'读取状态函数',
 intro:'实现 classify。正文提取后，A、B 各有一个状态。返回 交付状态|来源字母，例如 partial|A。',
 contract:['hit 表示找到原句，silent 表示读了正文但没有提及。两者都可以登记为读过的来源，只有 hit 能给出配置值。','empty、denied 和 timeout 都没有可引用的正文。来源按 A、B 顺序拼接。','两页都可读为 completed，只有一页为 partial，都不可读为 failed。没有来源也保留竖线。'],
 labels:{completed:'两页已读',partial:'部分完成',failed:'没有来源'},
 tests:cases({A:'hit',B:'hit'},[
 ['可比较',{},'completed|AB','都找到了。'],['脚本空壳',{B:'empty'},'partial|A','没有 B 正文。'],['第二页没写',{B:'silent'},'completed|AB','不能说 B 没有这个功能。'],['第一份被拒',{A:'denied'},'partial|B','只有 B。'],['两页均未写',{A:'silent',B:'silent'},'completed|AB','都读过。'],['都失败',{A:'denied',B:'empty'},'failed|','没有证据。'],['先超时',{A:'timeout'},'partial|B','失败不影响 B。'],['只读到一份且没写',{A:'silent',B:'denied'},'partial|A','只描述已读范围。'],['超时和拒绝',{A:'timeout',B:'denied'},'failed|','不能比较。'],['第一份为空',{A:'empty',B:'silent'},'partial|B','有正文才可登记。'],['后超时',{B:'timeout'},'partial|A','保留 A。']]),
 starter:"function classify(x) {\n  return 'completed|AB'\n}",
 solution:`function classify(x) {
  const refs = ['A','B'].filter(k => ['hit','silent'].includes(x[k])).join('')
  return ['failed','partial','completed'][refs.length] + '|' + refs
}`,
 handoff:project('用两份本地 HTML 测正文提取。可将 B 切换为空壳、未提及或拒绝，核对历史与 Markdown 的来源列表。')},
 {slug:'resume-run',heading:'调研 · 让旧回调停在取消之前',path:researchUnits[2].path,practice:blind('agent-resume-gate'),fn:'resume',title:'恢复判断函数',
 intro:'实现 resume。A 已保存，B 已经分配了调用编号。选出恢复后的第一个动作。',
 contract:['任务取消或版本不一致就返回 drop。若 B 已经保存，返回 report，不再执行。','剩余执行时间 ms 不大于 0，或者当前权限 policy 是 deny，返回 partial。A 仍然可用。','ask 要求批准编号 approved 与当前 call 相同，未匹配就返回 wait。只读 read 或批准有效才返回 run。'],
 labels:{drop:'丢弃',report:'交付已有报告',partial:'只交付 A',wait:'等待',run:'执行 B'},
 tests:cases({cancelled:false,rev:2,seen:2,saved:false,ms:80,policy:'ask',approved:null,call:'b2'},[
 ['停在批准页',{},'wait','不能默认同意。'],['批准',{approved:'b2'},'run','只对 b2 生效。'],['同名旧动作',{approved:'b1'},'wait','调用不同。'],['取消',{cancelled:true,approved:'b2'},'drop','批准不能恢复终态。'],['旧回调',{seen:1,saved:true},'drop','不能拿旧版本发布。'],['已保存',{saved:true},'report','跳过读取。'],['禁止',{policy:'deny',approved:'b2'},'partial','以当前权限为准。'],['只读',{policy:'read'},'run','无需批准。'],['没有时间',{ms:0,policy:'read'},'partial','预算不重置。'],['超时',{ms:-1},'partial','保留 A。'],['最后一刻保存',{saved:true,ms:0},'report','无需再分配读取预算。']]),
 starter:"function resume(x) {\n  return 'run'\n}",
 solution:`function resume(x) {
  if (x.cancelled || x.rev !== x.seen) return 'drop'
  if (x.saved) return 'report'
  if (x.ms <= 0 || x.policy === 'deny') return 'partial'
  return x.policy === 'ask' && x.approved !== x.call ? 'wait' : 'run'
}`,
 handoff:project('实现暂停和重启。服务端存检查点，允许一次批准。在延迟返回前取消，用版本条件更新证明旧请求不能再写报告。')},
 {slug:'audit-claim',heading:'调研 · 七个条目是七个候选吗？',path:researchUnits[3].path,practice:blind('agent-source-claim'),fn:'audit',title:'报告核对函数',
 intro:'实现 audit。报告只声称本次在 src/components 列出的候选数量。检查这句话能否交付。',
 contract:['run 与 sourceRun、call 与 sourceCall 要逐一相同。工具成功 ok 且目录存在 exists 才有依据，否则返回 unknown。','count 必须严格等于 candidates 的长度，不相等返回 wrong。scanned 包含跳过的目录和文件。','数字正确时，若 truncated 为真就返回 limited，要求补注截断。其余返回 pass。'],
 labels:{unknown:'缺少依据',wrong:'数字错误',limited:'需要标注截断',pass:'本次计数成立'},
 tests:cases({run:'r1',sourceRun:'r1',call:'c2',sourceCall:'c2',ok:true,exists:true,candidates:['A','B','C','D'],count:4,scanned:7,truncated:false},[
 ['四个候选',{},'pass','按数组计数。'],['写成七个',{count:7},'wrong','扫描量不能替代候选数。'],['跨任务',{sourceRun:'r2'},'unknown','不能借证据。'],['错回执',{sourceCall:'c3'},'unknown','不是该次返回。'],['目录不存在',{exists:false,count:0},'unknown','缺目录与空目录不同。'],['空目录',{candidates:[],count:0},'pass','确实没有找到候选。'],['上限',{truncated:true},'limited','还可能有更多。'],['截断且数错',{count:7,truncated:true},'wrong','先纠正计数。'],['清单读取失败也没有本次扫描结果',{ok:false},'unknown','没有成功的调用。'],['字符串',{count:'4'},'wrong','拒绝自动转换。'],['只经过四项',{scanned:4},'pass','扫描数对本句无影响。']]),
 starter:"function audit(x) {\n  return 'pass'\n}",
 solution:`function audit(x) {
  if (x.run !== x.sourceRun || x.call !== x.sourceCall ||
      !x.ok || !x.exists) return 'unknown'
  if (x.count !== x.candidates.length) return 'wrong'
  return x.truncated ? 'limited' : 'pass'
}`,
 handoff:project('做候选数量核对页。展示工具原始返回和报告，允许切换到另一次调用，拦截错误引用。下载与历史使用同一份已核对结果。')}
]
