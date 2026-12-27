import {transferConfigs} from './transferTasks'
import {researchConfigs} from './researchTasks'
import {evidenceConfigs} from './evidenceTasks'
import {coachConfigs} from './coachTasks'
import { blind, inputs } from '../foundation'
import { markdownUnits } from '../markdownUnits'

type Sample = {name:string;trace:object;expected:string;reason:string}
export type Exercise = {
  slug:string;heading:string;fn:string;title:string;intro:string;path:string;practice:string
  handoff?:string;contract:string[];starter:string;solution:string;tests:Sample[];labels:Record<string,string>
}
function exercise(config:Exercise){
  return {...config,goal:config.intro,start:config.starter,steps:config.contract,
    document:['# '+config.heading,config.intro,...config.contract,JSON.stringify(config.tests,null,2),
      config.handoff||'请在独立目录实现 '+config.fn+' 并写测试。按顺序复现这些模拟输入，保留起始稿，再补一组变体。无需联网，无需读取个人数据。'].join('\n\n')}
}
const row=(name:string,raw:string,verified:number|null,expected:string,reason:string):Sample=>({name,trace:{raw,verified},expected,reason})
export const intake=exercise({
  slug:'check-extraction',heading:'简历抽取 · 拦下没有依据的年限',fn:'check',title:'校验函数',
  intro:'实现 check({raw, verified})。raw 是模型返回的文本。verified 来自独立核过的材料，只关注 years 一个字段。',path:inputs[1].path,practice:blind('llm-resume-proof'),
  contract:['按顺序检查能否解析为 JSON、是否为对象且含 years、值是否为非负整数或 null。允许对象有其他字段。','verified 是已核实的年限，null 表示没写。必须严格相同才可通过，不能用默认的 0 代替。','返回一个英文标签，按最早出错的位置判断。'],
  labels:{parse:'JSON 语法错误',shape:'结构或字段类型错误',verify:'与原文不符，转核对',ok:'可接受'},
  tests:[
    row('凭空多了五年','{"years":5}',null,'verify','数字格式没错，原文没有年限。'),
    row('给定零年','{"years":0}',0,'ok','零年有明确依据。'),
    row('消息没收完','{"years":',2,'parse','还无法解析成对象。'),
    row('没写年限','{"years":null}',null,'ok','明确保留未知。'),
    row('漏字段','{}',null,'shape','缺少字段和给出 null 不同。'),
    row('数字字符串','{"years":"2"}',2,'shape','本题不接受隐式转换。'),
    row('负数','{"years":-1}',null,'shape','年限不能为负。'),
    row('小数','{"years":1.5}',2,'shape','本题按整年抽取。'),
    row('空对象之外','null',null,'shape','null 不能充当整份结果。'),
    row('漏掉已知值','{"years":null}',3,'verify','空值虽合法，却丢掉了原文信息。'),
    row('带姓名','{"name":"小林","years":3}',3,'ok','额外字段不影响本次判断。'),
  ],
  starter:`function check({raw, verified}) {
  // 先解析，再检查结构，最后核实内容
  return 'ok'
}`,
  solution:`function check({raw, verified}) {
  let obj
  try { obj = JSON.parse(raw) } catch { return 'parse' }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) ||
      !Object.hasOwn(obj, 'years')) return 'shape'
  const y = obj.years
  if (y !== null && (!Number.isInteger(y) || y < 0)) return 'shape'
  return y === verified ? 'ok' : 'verify'
}`
})
const replay=(name:string,events:string[],expected:string,reason:string):Sample=>({name,trace:{events},expected,reason})
export const frames=exercise({
  slug:'stream-frame',heading:'流式显示 · 补上最后一帧',fn:'renderTurn',title:'消息更新函数',
  intro:'实现 renderTurn({events})。模拟一条消息，分别记录屏幕文字、绘制次数和是否写入历史。',path:markdownUnits[2].path,practice:blind('stream-frame-tail'),
  contract:['+ 后是追加的原文。frame 只在有新内容时画一次完整原文，连续几段可以合并。','done 表示正常结束。有待画内容就立刻补画，非空白答案才写入历史。stop 表示中断，只保留已画内容，不提交。','第一个结束信号之后忽略所有事件。序列还没结束也不能提交。返回 屏幕文字|次数|状态，例如 甲乙|1|save。'],
  labels:{save:'正常结束并提交',skip:'不提交'},
  tests:[
    replay('结束早于绘制',['+甲','frame','+乙','done','frame'],'甲乙|2|save','第二次更新尚未执行，结束时需要补画。'),
    replay('中间没有回调',['+甲','+乙','done'],'甲乙|1|save','一次显示两段。'),
    replay('回调已经执行',['+甲','frame','done'],'甲|1|save','没有新的变化。'),
    replay('连续两帧',['+甲','frame','frame','+乙','frame','done'],'甲乙|2|save','空闲帧不做事。'),
    replay('取消后才到达',['+甲','frame','+乙','stop','frame','done'],'甲|1|skip','按本练习约定中断时丢弃待绘内容。'),
    replay('取消时还没画',['+甲','stop'],'|0|skip','没有已显示的文字。'),
    replay('迟到的正文',['+甲','done','+乙','frame','done'],'甲|1|save','第一次结束之后就不再接受变化。'),
    replay('仍在接收',['+甲','frame','+乙'],'甲|1|skip','第二段还在等待。'),
    replay('没有正文',['done'],'|0|skip','没有消息可提交。'),
    replay('只有空格',['+ ','done'],' |1|skip','绘制原文和是否提交分开判断。'),
    replay('拆开的标记',['+**免','+运费**','frame','done'],'**免运费**|1|save','保留 Markdown 原文，交给整条解析。'),
  ],
  starter:`function renderTurn({events}) {
  // 保存原文和上一次绘制的结果
  return '|0|skip'
}`,
  solution:`function renderTurn({events}) {
  let raw = '', screen = '', count = 0, status = 'skip'
  for (const e of events) {
    if (e === 'stop') break
    if (e.startsWith('+')) raw += e.slice(1)
    if ((e === 'frame' || e === 'done') && screen !== raw) {
      screen = raw
      count++
    }
    if (e === 'done') {
      if (raw.trim()) status = 'save'
      break
    }
  }
  return [screen, count, status].join('|')
}`
})
export const exercises=[intake,frames,...coachConfigs.map(exercise),...evidenceConfigs.map(exercise),...researchConfigs.map(exercise),...transferConfigs.map(exercise)]
export type ExerciseTask=typeof frames
