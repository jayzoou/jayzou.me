import data from '../retrieval.json'

type Sample = { vector:string[]; words:string[]; k:number; order:number[]|null }
type Case = { name:string; trace:Sample; expected:string; reason:string }
const pool = data.rows.find(x=>x.id==='Q05')!.candidates
function lane(key:'v'|'w'){
  return pool.filter(x=>x[key]!==null).sort((a,b)=>a[key]!-b[key]!).map(x=>x.key)
}
const live = {vector:lane('v'),words:lane('w'),k:3,order:pool.slice().sort((a,b)=>a.r-b.r).map(x=>x.f-1)}
export const labels={'A,B':'返回段落代号组成的数组，按最终顺序排列。','[]':'没有候选，返回空数组。'}
export const tests:Case[] = [
  {name:'Q05 · 重排成功',trace:live,expected:'A,K,G',reason:'重排名次按 index 映回融合列表。原先排第一的 N 退到第四，前三段已经容不下它。'},
  {name:'Q05 · 模拟超时',trace:{...live,order:null},expected:'N,K,C',reason:'回到两路融合。N 在两路都是第三，累加后超过只在一路排第一的 A。'},
  {name:'只命中一路',trace:{vector:[],words:['F','P'],order:null,k:5},expected:'F,P',reason:'另一路没有命中时，不要补上不存在的名次。'},
  {name:'重复出现',trace:{vector:['C','C','B'],words:['B'],order:null,k:2},expected:'B,C',reason:'同一路中 C 只按首次出现的位置算一次。'},
  {name:'同分',trace:{vector:['V','A'],words:['A','V'],order:null,k:1},expected:'A',reason:'两段总分相同，按本练习约定用代号升序。'},
  {name:'索引重复',trace:{vector:['D','B'],words:[],order:[1,1],k:2},expected:'D,B',reason:'不能确认完整顺序，整批回退。'},
  {name:'索引越界',trace:{vector:['Z','W'],words:[],order:[1,2],k:1},expected:'Z',reason:'即使第一个索引有效，也需要校验完整响应。'},
  {name:'只返回部分',trace:{vector:['P','H'],words:['G'],order:[1],k:1},expected:'G',reason:'索引必须覆盖合并后的全集。不要把缺失当成低分。'},
  {name:'尾段进前三',trace:{vector:['X','Y','Z','W'],words:[],order:[3,0,2,1],k:3},expected:'W,X,Z',reason:'先完成重排，再截取 k 段。'},
  {name:'空集合',trace:{vector:[],words:[],order:[],k:3},expected:'',reason:'没有段落就没有引用。'}
]
export const contract = [
  'vector 和 words 按名次给出段落代号。每路每个代号只取首次位置，首位计 1。各路累加 1 / (60 + 名次)，缺席贡献为零。',
  '按总分降序，同分按代号字母升序。保留完整列表。项目按原始 chunkId 打破平局，练习中以代号代替。',
  'order 是重排后的次序，每个整数指向融合列表从 0 开始的位置。必须恰好覆盖所有位置各一次。null 表示超时，任何异常都保留完整融合顺序。',
  '最后取前 k 个，返回数组。例如 ["N","A"]，校验时会转成 N,A。'
]
export const starter = `function rank({vector, words, order, k}) {
  // 1. 分路累计倒数排名，再合并同一段
  // 2. 排好融合列表，校验整个 order
  // 3. 最后才截取 k 个
  return vector.slice(0, k)
}`
export const solution = `function rank({vector, words, order, k}) {
  const scores = new Map()
  for (const lane of [vector, words]) {
    const seen = new Set()
    lane.forEach((id, i) => {
      if (seen.has(id)) return
      seen.add(id)
      scores.set(id, (scores.get(id) || 0) + 1 / (61 + i))
    })
  }
  const pool = [...scores.keys()].sort((a,b) =>
    scores.get(b) - scores.get(a) || a.localeCompare(b))
  const valid = Array.isArray(order) && order.length === pool.length &&
    new Set(order).size === pool.length &&
    order.every(i => Number.isInteger(i) && i >= 0 && i < pool.length)
  return (valid ? order.map(i => pool[i]) : pool).slice(0,k)
}`
export const rankTask = {
  heading:'融合排序与超时回退',slug:'rag-ranking',
  goal:'写 rank(trace)，保留两路证据，验证重排返回的位置。用 Q05 解释哪一次丢掉了证据。',
  steps:contract,start:starter,solution,
  document:['# 融合排序与超时回退','离线复现 Q05。第一组是真实排名，第二组在同一批候选上模拟超时，其他为边界测试。无需连接数据库或模型。',...contract,JSON.stringify(tests,null,2),'保留起始代码与草稿，单独实现 rank 并核验十组输入。若已打开 kb-qa，可对照 lib/rag/ranking.mjs 与 evals/results/day33-37/retrieval.json，复查前三段与前五段。不要操作个人数据。'].join('\n\n')
}
