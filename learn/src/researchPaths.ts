const unit=(key:string,title:string)=>({id:key,path:'/courses/research-agent/'+key+'/',title})
export const researchUnits=[
 unit('loop','读过的网页，为什么又读了一次？'),
 unit('read','第二页没写，还是没读到？'),
 unit('resume','关掉进程，能从第二页接着读吗？'),
 unit('report','点开引用，就能证明这句话吗？'),
 unit('review','再审一遍，改对了什么？'),
 unit('hosts','同一套工具，为什么数出两个答案？')
]
const lab=(slug:string)=>'/projects/?lesson='+slug
export const researchQuestions={
 'agent-loop-receipt':{...researchUnits[0],lab:lab('guard-call'),action:'写调用检查函数'},
 'agent-page-gap':{...researchUnits[1],lab:lab('reading-state'),action:'判断两页的读取情况'},
 'agent-resume-gate':{...researchUnits[2],lab:lab('resume-run'),action:'恢复待批准的任务'},
 'agent-source-claim':{...researchUnits[3],lab:lab('audit-claim'),action:'校验候选数量'},
 'agent-review-change':{...researchUnits[4],lab:lab('audit-claim'),action:'复核修改后的数字'},
 'agent-host-boundary':{...researchUnits[5],lab:lab('guard-call'),action:'排查工具重复调用'},
}
