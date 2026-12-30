import { verifications } from '../../../../../shared/ai/activities'
import { ExperimentButton } from '../../../ai/Verification'
import LearningLinks from '../../../LearningLinks'

export default function EvidenceLinks() {
  return <>
    <ExperimentButton target={verifications.library} compact />
    <LearningLinks route="compare">去学习站，给这三份回答重新判一次</LearningLinks>
  </>
}
