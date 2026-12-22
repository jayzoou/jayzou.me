import {coachUnits} from '../coachPaths'
import {blind} from '../foundation'
import sample from '../coachExample.json' with {type:'json'}
import type {Exercise} from './foundationTasks'
const {questions}=sample

const handoff=(step:string)=>[
  '面试教练项目 · 本地接续',
  '在独立目录按所选任务方式工作。先跑样例，保留原稿，写明失败用例和实际结果。仅检查时不改代码，只搭骨架时把核心函数留空。',
  '若选择完整实现，先完成这节的函数和可运行测试，再用 Next.js App Router 的本地页面和路由演示以下场景。',
  step,
  '材料只含公开题目和模拟输入。使用固定响应，注明哪些请求是模拟的。需要持久化时使用独立测试库，连接由环境提供。请附启动命令、变体测试和验证记录。'
].join('\n')
const query=(name:string,topic:string,difficulty:string,count:unknown,expected:string,reason:string)=>({
  name,trace:{topic,difficulty,count,bank:questions.map(({id,topic,difficulty})=>({id,topic,difficulty}))},expected,reason
})
const clear=['clear','clear','clear','clear']
const grade=(name:string,levels:unknown,expected:string,reason:string)=>({name,trace:{levels},expected,reason})
const save=(name:string,change:object,expected:string,reason:string)=>({
  name,trace:{viewer:'A',owner:'A',revision:3,base:3,question:'react-m-01',current:'react-m-01',parent:'r1',last:'r1',corrected:false,confirmed:true,now:10,until:11,...change},expected,reason
})
export const coachConfigs:Exercise[]=[
 {
  handoff:handoff('在 app/api/chat/route.ts 的工具执行前验证主题、难度和题量。用两次模拟生成夹一次本地查询。页面的题号从查询结果取，展示题量不足、空结果和参数非法三种情况。'),
  slug:'coach-tool',heading:'面试教练 · 从工具取出真实题号',fn:'draw',title:'抽题函数',path:coachUnits[1].path,practice:blind('sdk-tool-truth'),
  intro:'实现 draw({topic,difficulty,count,bank})。收到抽题请求后，先校验参数，再按题库顺序返回题号。',
  contract:['topic 只能为 react、performance、engineering，difficulty 只能为 easy、medium、hard。count 须为 1 到 5 的整数，否则返回 invalid。','两项完全匹配才入选。最多取 count 条，用英文逗号连接题号，没有匹配项就返回 empty。','试着替换 bank 里的题号。工具只能返回查到的记录。回到项目时，对照 lib/question-tool.ts 看服务端如何返回原题。'],
  labels:{invalid:'输入不合法',empty:'合法但没有匹配项'},
  tests:[
   query('两道中等题','react','medium',2,'react-m-01,react-m-02','按题库顺序截取。'),
   query('数量不足','react','medium',5,'react-m-01,react-m-02,react-m-03','不编造第四题。'),
   query('数量超限','react','medium',6,'invalid','先拒绝，再谈查询。'),
   query('字符串','react','medium','1','invalid','不做隐式转换。'),
   query('主题拼错','React','medium',1,'invalid','主题有大小写要求。'),
   query('未知难度','react','high',2,'invalid','枚举里没有 high。'),
   query('没有难题','react','hard',1,'empty','查询成功，结果为空。'),
   query('同难度异主题','performance','medium',1,'perf-m-01','按主题过滤之后再截取。'),
   query('工程题','engineering','medium',1,'eng-m-01','从题库取短编号。'),
   query('简单题','react','easy',1,'react-e-01','不要混入中等题。'),
   query('非整数','react','medium',1.2,'invalid','题数必须为整数。'),
  ],
  starter:`function draw({topic,difficulty,count,bank}) {
  return bank.slice(0,count).map(q=>q.id).join(',')
}`,
  solution:`function draw({topic,difficulty,count,bank}) {
  if (!['react','performance','engineering'].includes(topic) ||
      !['easy','medium','hard'].includes(difficulty) ||
      !Number.isInteger(count) || count<1 || count>5) return 'invalid'
  return bank.filter(q=>q.topic===topic && q.difficulty===difficulty)
    .slice(0,count).map(q=>q.id).join(',') || 'empty'
}`
 },
 {
  handoff:handoff('在 app/api/evaluate/route.ts 返回四项依据、总分和第一处缺口。无效等级最多重试一次，两次都无效就保留草稿。把同一份答案的模型分数和逐项核对并排展示。'),
  slug:'coach-score',heading:'面试教练 · 算分并选出第一处缺口',fn:'score',title:'分项计分函数',path:coachUnits[2].path,practice:blind('coach-grade-proof'),
  intro:'实现 score({levels})。模型只给等级，应用算分并选追问方向。先判断结果能不能用。',
  contract:['levels 必须为四项数组，顺序是 concept、mechanism、impact、tradeoff。仅接受 missing、partial、clear 三种字符串，对应 0、12、25 分。无效时返回 invalid。','按顺序先找第一项 missing，没有再找第一项 partial。全对返回 boundary，继续问适用边界。','用竖线连接总分和方向，例如 50|impact。对照 lib/anchors.ts。四个合法等级依然可能与原文不符，留给读者核对。'],
  labels:{invalid:'整份拒收'},
  tests:[
   grade('漏掉重排和选值',[...clear.slice(0,2),'missing','missing'],'50|impact','先补重排影响。'),
   grade('只有部分覆盖',['partial',...clear.slice(1)],'87|concept','按 12 分计算。'),
   grade('补尚未回答的部分',['partial','clear','partial','missing'],'49|tradeoff','先找缺失项。'),
   grade('全部覆盖',clear,'100|boundary','再看什么情况下下标可用。'),
   grade('全部没说',Array(4).fill('missing'),'0|concept','先解释身份。'),
   grade('两处说了一半',['clear','partial','partial','clear'],'74|mechanism','同档按顺序。'),
   grade('少一项',clear.slice(1),'invalid','缺失字段与判定未覆盖不同。'),
   grade('多一项',[...clear,'clear'],'invalid','这版只有四项。'),
   grade('字段拷成了要求',['说明重排',...clear.slice(1)],'invalid','量表文字不能当作等级。'),
   grade('没有结果',null,'invalid','不要记为零分。'),
   grade('嵌套数组',[['clear'],...clear.slice(1)],'invalid','不能依赖数组转字符串。'),
  ],
  starter:`function score({levels}) {
  return '100|boundary'
}`,
  solution:`function score({levels}) {
  const points = new Map([['missing',0],['partial',12],['clear',25]])
  if (!Array.isArray(levels) || levels.length!==4 ||
      !levels.every(x=>points.has(x))) return 'invalid'
  const i = levels.includes('missing') ? levels.indexOf('missing') : levels.indexOf('partial')
  const keys = ['concept','mechanism','impact','tradeoff']
  return levels.reduce((s,k)=>s+points.get(k),0)+'|'+(keys[i] || 'boundary')
}`
 },
 {
  handoff:handoff('在 lib/practice-store.ts 保存初答、题号、评分规则、追问和指向初答的补答。在事务内校验版本。用两个测试身份和两个窗口验证冲突、保留草稿、过期、删除与刷新。'),
  slug:'coach-save',heading:'面试教练 · 这次补答还能提交吗？',fn:'decide',title:'补答检查函数',path:coachUnits[3].path,practice:blind('coach-followup-parent'),
  intro:'实现 decide(t)。把练习存档和偏好读取放在同一次判断中。输入包含服务端查得的身份、记录和当前时间。',
  contract:['viewer 和 owner 不同先返回 denied。客户端的 base 与服务端 revision 不同，返回 stale。','question 必须是 current，parent 必须是最近的初答 last。编号非空且从未补答过（corrected 为 false），否则返回 reject。','可以提交时，只有 confirmed 为 true 且 now 小于 until 才返回 styled，其余返回 plain。过期不会阻止补答。','本题模拟一次判断。对照 lib/practice-store.ts，真正写入还要在事务里检查版本。切勿信任客户端声明的 owner。'],
  labels:{denied:'无权限',stale:'重新读取',reject:'补答无效',styled:'应用偏好',plain:'使用默认语气'},
  tests:[
   save('同一轮',{},'styled','版本和归属吻合。'),
   save('身份错误且版本旧',{viewer:'B',base:1},'denied','首先检查所有者。'),
   save('另一窗口先提交',{base:2},'stale','保留草稿，重新载入。'),
   save('猜了未来版本',{base:4},'stale','必须相等。'),
   save('换了原题',{question:'perf-m-01'},'reject','题号不能变。'),
   save('指向旧初答',{parent:'r0'},'reject','只能承接当前追问。'),
   save('没有初答',{parent:'',last:''},'reject','两个空值相等也不成立。'),
   save('重复补答',{corrected:true},'reject','一轮只补一次。'),
   save('刚好到期',{now:11},'plain','到期时已经失效。'),
   save('已撤回',{confirmed:false},'plain','未来的到期时间不能代表同意。'),
   save('过期以后',{now:12},'plain','仍可作答。'),
  ],
  starter:`function decide(t) {
  return t.confirmed ? 'styled' : 'plain'
}`,
  solution:`function decide(t) {
  if (t.viewer!==t.owner) return 'denied'
  if (t.base!==t.revision) return 'stale'
  if (!t.question || t.question!==t.current ||
      !t.parent || t.parent!==t.last || t.corrected!==false) return 'reject'
  return t.confirmed===true && t.now<t.until ? 'styled' : 'plain'
}`
 }
]
