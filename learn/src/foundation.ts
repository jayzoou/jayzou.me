import {transferQuestions} from './transferPaths'
import {researchQuestions} from './researchPaths'
import {evidenceQuestions} from './evidencePaths'
import { coachQuestions } from './coachPaths'
import { markdownUnits } from './markdownUnits'

export const inputs = [
  { id: 'history', title: '把同一句追问发两次', path: '/courses/model-input/history/' },
  { id: 'contract', title: 'JSON 能解析，还会错在哪里？', path: '/courses/model-input/contract/' },
  { id: 'review', title: '四版提示，谁看出了问题？', path: '/courses/model-input/review/' },
]
export const intakeLab = '/projects/?lesson=check-extraction'
export const frameLab = '/projects/?lesson=stream-frame'
export const foundationQuestions = {
  ...coachQuestions,
  ...evidenceQuestions,
  ...researchQuestions,
  ...transferQuestions,
  'llm-resume-proof': { ...inputs[1], lab: intakeLab, action: '写简历校验函数' },
  'llm-review-control': { ...inputs[2], lab: intakeLab, action: '用错例检查校验函数' },
  'stream-frame-tail': { ...markdownUnits[2], lab: frameLab, action: '写消息更新函数' },
  'stream-history-cost': { path: markdownUnits[2].path + '#cost', title: '重写时保留哪一份', lab: '/projects/?lesson=stream', action: '验证断流后的追问' },
}
export const blind = (id: keyof typeof foundationQuestions) => '/practice/?id=' + id + '&mode=blind'
