import {evidenceUnits} from '../evidencePaths'
import {blind} from '../foundation'
import type {Exercise} from './foundationTasks'
const handoff=(detail:string)=>[
 '在独立目录实现知识库小项目。先读任务模式，检查模式只报告问题，骨架模式留空核心函数。保留起始稿和失败记录。',
 '完整实现时，先把函数与变体测试跑通，再做一个本机 Web 页面和服务端接口。只用所给的模拟材料，使用临时存储，不读个人资料。',
 detail,'交付可运行代码、启动命令、一次失败和修复后的同题对照。注明模拟部分。'
].join('\n')
function scenario(base:object,rows:[string,object,string,string][]){
 return rows.map(([name,change,expected,reason])=>({name,trace:{...base,...change},expected,reason}))
}
export const evidenceConfigs:Exercise[]=[
 {slug:'cite-version',heading:'知识库 · 从消息找回原句',path:evidenceUnits[0].path,practice:blind('rag-citation-version'),
 fn:'locate',title:'引用定位函数',intro:'实现 locate。手上有两轮回答，每轮的 [2] 可能指向不同文件。判断此刻能读到哪个版本。',
 contract:['先查当前授权 allowed。无权、找错消息或编号都返回 hidden。编号必须是从 1 开始的整数。','消息是 m1 时用 first，m2 用 second。数组中存的是稳定版本号，kept 列出仍有原文的版本。','有权但原版已清除就返回 gone。其余情况返回当时的版本号，即使 latest 已变化。'],
 labels:{hidden:'不可读',gone:'原版缺失'},
 tests:scenario({allowed:true,message:'m1',number:2,first:['a1','b1'],second:['c1','a2'],kept:['a1','b1','a2','c1'],latest:'a2'},[
 ['旧答',{},'b1','限定第一条消息。'],['新版',{message:'m2'},'a2','第二轮重新编号。'],['撤权',{allowed:false},'hidden','禁止发出内容。'],['无权且缺失',{allowed:false,kept:[]},'hidden','也不能透露版本是否存在。'],['原文删除',{kept:['a2']},'gone','新版不能补位。'],['错消息',{message:'m3'},'hidden','没有编号表。'],['负数',{number:-1},'hidden','不允许逆序索引。'],['零',{number:0},'hidden','编号从一开始。'],['文本',{number:'2'},'hidden','拒绝自动转换。'],['越界',{number:3},'hidden','不能在另一轮找。'],['已换版',{latest:'b2',number:1},'a1','重传不改旧编号。']]),
 starter:"function locate(t) { return t.latest }",
 solution:`function locate(t) {
  if (!t.allowed || !Number.isInteger(t.number) || t.number < 1) return 'hidden'
  const refs = t.message === 'm1' ? t.first : t.message === 'm2' ? t.second : []
  const key = refs[t.number - 1]
  if (!key) return 'hidden'
  return t.kept.includes(key) ? key : 'gone'
}`,handoff:handoff('建两条消息、两版文件，分别给 A 和 B 登录。撤权后用旧地址再点一次。服务端重新检查库与消息归属，展示页码、原句和版本，测试删除后失效。')},
 {slug:'scope-query',heading:'知识库 · 把选库范围留在服务端',path:evidenceUnits[1].path,practice:blind('rag-rewrite-scope'),fn:'route',title:'查询范围函数',
 intro:'实现 route。传入的数据已经过分词，比较整词，避免用 115 秒匹配 15 秒。',
 contract:['原库 selected 不在授权数组 allowed 内，返回 stop。','拟查库 target 与原库不同，或 terms 少了 required 中任一词，返回 original，仅保留原句。','其余情况返回 both。演示只做条件检查，应用还需检查句意，所有查询限定原库。'],
 labels:{stop:'停止',original:'只用原句',both:'原句与扩展'},
 tests:scenario({allowed:['客服','商城'],selected:'客服',target:'客服',required:['客服','15秒','不'],terms:['客服','15秒','不','心跳']},[
 ['保留限定',{},'both','增补术语。'],['只允许商城',{allowed:['商城']},'stop','授权优先。'],['扩大范围',{target:'商城'},'original','有权限也不能换库。'],['改数字',{terms:['客服','115秒','不']},'original','按词比较。'],['去否定',{terms:['客服','15秒']},'original','含义改变。'],['去对象',{terms:['15秒','不']},'original','保留对象。'],['词序不同',{terms:['15秒','不','客服']},'both','这一步只比较词。'],['空改写',{terms:[]},'original','仍可问原句。'],['无授权',{allowed:[]},'stop','不能回退全局。'],['新增限制',{required:['客服','大促']},'original','时间范围不能丢。'],['只有一个限定',{required:['心跳']},'both','按输入检查。']]),
 starter:"function route(t) { return 'both' }",
 solution:`function route(t) {
  if (!t.allowed.includes(t.selected)) return 'stop'
  if (t.target !== t.selected || !t.required.every(w => t.terms.includes(w))) return 'original'
  return 'both'
}`,handoff:handoff('给两个库分别放入 15 秒心跳、45 秒断连和商城规则。模拟两路检索，显示原词、丢掉的条件、实际库和回退原因。加入问候不检索的分支。')},
 {slug:'measure-proof',heading:'知识库 · 算出首条排名与证据缺口',path:evidenceUnits[2].path,practice:blind('rag-group-recall'),fn:'measure',title:'必要组评估函数',
 intro:'实现 measure({ranks,k})。每组只记首个位置。0 表示未检到，超过 k 也不计。',
 contract:['空数组表示无答案题，返回 refusal。其他输入都是非负整数排名，k 为正整数。','返回 首条排名|覆盖组数|总组数。前 k 名没有任何依据，首条排名记作 0。','同一段可支持两组。名次相同也要分别算组。用首条排名可继续算倒数，缺失时记 0。'],
 labels:{refusal:'另计拒答'},
 tests:scenario({ranks:[1,3,0],k:5},[
 ['融合',{},'1|2|3','缺一组。'],['重排',{ranks:[1,2,4]},'1|3|3','第一未动。'],['无依据',{ranks:[]},'refusal','不参加均值。'],['全漏',{ranks:[0,0]},'0|0|2','仍是可答题。'],['乱序',{ranks:[3,2]},'2|2|2','取最小正数。'],['边界',{ranks:[5,6]},'5|1|2','含第五。'],['缩减',{k:1},'1|1|3','保留一个。'],['同段两组',{ranks:[2,2]},'2|2|2','分别计组。'],['单组',{ranks:[3]},'3|1|1','倒数是三分之一。'],['未入选',{ranks:[6]},'0|0|1','第六不计。'],['加预算',{k:8,ranks:[0,7]},'7|1|2','按 k 过滤。']]),
 starter:"function measure({ranks}) { return [ranks[0],ranks.length,ranks.length].join('|') }",
 solution:`function measure({ranks,k}) {
  if (!ranks.length) return 'refusal'
  const kept = ranks.filter(r => r > 0 && r <= k)
  return [kept.length ? Math.min(...kept) : 0, kept.length, ranks.length].join('|')
}`,handoff:handoff('做一个逐题评分器。固定版本和必要原句，录入两组候选，换 k 展示首条倒数排名、完整率和无答案题，按题回看消失的段落。')},
 {slug:'next-search',heading:'知识库 · 判断下一次检索有没有用',path:evidenceUnits[3].path,practice:blind('rag-exception-loop'),fn:'decide',title:'补查决策函数',
 intro:'实现 decide。根据已经发出的材料判断下一步。missing 表示还缺的必要组数。',
 contract:['证据已齐，结论可核对时返回 done，条件套错就返回 check。','仍缺组时，任一项成立即停止并返回 stop。条件包括剩余毫秒不足或等于零、已查两轮、查询越界、没有新增材料。','其他情况返回 search，只补缺的那一组。首次检索也算一轮。'],
 labels:{done:'结束',check:'复核条件',stop:'停止并说明不足',search:'补查'},
 tests:scenario({missing:1,correct:false,left:800,round:1,inScope:true,added:2},[
 ['仅有指引',{},'search','还缺正文。'],['条件套错',{missing:0},'check','无需检索。'],['已经正确',{missing:0,correct:true},'done','直接结束。'],['时间耗尽',{left:0},'stop','预算已用完。'],['超时',{left:-23},'stop','避免发新请求。'],['轮数',{round:2},'stop','已经补过。'],['越界',{inScope:false},'stop','不扩库。'],['没有新材料',{added:0},'stop','重复没有进展。'],['自信但缺依据',{correct:true},'search','先找依据。'],['已齐且到限',{missing:0,round:2},'check','复核已有材料。'],['缺两组',{missing:2},'search','限定缺口。']]),
 starter:"function decide(t) { return t.correct ? 'done' : 'search' }",
 solution:`function decide(t) {
  if (!t.missing) return t.correct ? 'done' : 'check'
  if (t.left <= 0 || t.round >= 2 || !t.inScope || !t.added) return 'stop'
  return 'search'
}`,handoff:handoff('模拟商城大促的默认值和例外，分别复现少一条证据、证据齐但引用错、相同候选反复出现。展示每轮条件、引用与停止原因，再把图候选加到固定预算中重测。')}
]
