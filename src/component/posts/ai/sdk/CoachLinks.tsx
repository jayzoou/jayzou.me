import LearningLinks from '../../../LearningLinks'

export default function CoachLinks() {
  return <LearningLinks route="grading" extra={{ receipt: '检查写入后丢失的回执', conflict: '核对两个窗口的版本' }}>
    拿同一份作答，逐项复核这 100 分
  </LearningLinks>
}
