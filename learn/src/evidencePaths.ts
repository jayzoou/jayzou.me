const unit=(slug:string,title:string)=>({id:slug,path:'/courses/retrieval-decisions/'+slug+'/',title})
export const evidenceUnits=[
 { id: 'versions', path: '/courses/grounded-answers/versions/',title:'旧回答里的 [2]，今天还能打开吗？'},
 unit('rewrite','改写查询时，哪些词不能丢？'),
 unit('metrics','命中一段算答全了吗？'),
 unit('compare','什么时候值得再查一次？')
]
const lab=(slug:string)=>'/projects/?lesson='+slug
export const evidenceQuestions={
 'rag-citation-version':{...evidenceUnits[0],lab:lab('cite-version'),action:'定位旧引用'},
 'rag-rewrite-scope':{...evidenceUnits[1],lab:lab('scope-query'),action:'检查查询范围'},
 'rag-group-recall':{...evidenceUnits[2],lab:lab('measure-proof'),action:'计算必要组覆盖'},
 'rag-exception-loop':{...evidenceUnits[3],lab:lab('next-search'),action:'决定是否再查'},
 'rag-encoder-cutover':{...evidenceUnits[3],path:evidenceUnits[3].path+'#migration',lab:lab('measure-proof'),action:'计算必要组覆盖'},
 'rag-graph-displacement':{...evidenceUnits[3],path:evidenceUnits[3].path+'#graph',lab:lab('next-search'),action:'判断是否继续检索'},
}
