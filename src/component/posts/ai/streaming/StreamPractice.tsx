import LearningLinks from '../../../LearningLinks'

export default function StreamPractice({ markdown = false }: { markdown?: boolean }) {
  return markdown
    ? <LearningLinks route="split" prefix="去学习站试试 " extra={{ flush: '检查最后一次更新' }}>挪动切点，比较两种解析结果</LearningLinks>
    : <>
      <LearningLinks route="stream" prefix="去学习站试试 ">中途断开，再检查下一次追问带了什么</LearningLinks>
      <LearningLinks route="terminal">断流后重新请求，旧片段和新回答怎么分开？</LearningLinks>
    </>
}
