export const coachOverview = {path:'/courses/interview-coach/',title:'做一个会追问的面试教练'}
const unit=(slug:string,title:string,goal:string)=>({id:slug,path:coachOverview.path+slug+'/',title,goal})
export const coachUnits=[
  unit('messages','气泡里的字去哪了？','从请求查到首段文字，再查刷新后读到的版本。'),
  unit('tool','这道题从哪儿来？','让工具抽五道题，看看题库里只有三道时该怎么办。'),
  unit('grading','三次满分，答全了吗？','给同一份回答打分，逐项核对模型漏看的地方。'),
  unit('follow-up','追问该问哪一句？','把第二行移到第一行，看看备注跟着谁。'),
  unit('memory','换个会话，还记得什么？','轮流用两个身份保存、修改和撤销偏好。'),
]
const lab=(slug:string)=>'/projects/?lesson='+slug
export const coachQuestions={
  'sdk-text-stream':{...coachUnits[0],lab:lab('stream-frame'),action:'补齐显示的最后一帧'},
  'sdk-tool-truth':{...coachUnits[1],lab:lab('coach-tool'),action:'校验抽题参数'},
  'coach-grade-proof':{...coachUnits[2],lab:lab('coach-score'),action:'实现分项计分'},
  'coach-followup-parent':{...coachUnits[3],lab:lab('coach-save'),action:'核对补答归属'},
  'coach-expiry':{...coachUnits[4],lab:lab('coach-save'),action:'检查身份与版本'},
  'react-line-identity':{...coachUnits[3],lab:lab('coach-score'),action:'复核分项算分'},
}
