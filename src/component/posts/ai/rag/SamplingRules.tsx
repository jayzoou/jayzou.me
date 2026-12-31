import { useContext, useState } from 'react'
import { askInArticle } from '../../../../lib/ai/articleSelection'
import { ReadingIndex } from '../../../../lib/ai/readingIndex'
import styles from './SamplingRules.module.css'

export default function SamplingRules() {
  const index = useContext(ReadingIndex)
  const [sale, setSale] = useState(true)
  const question = sale ? '大促期间，为什么普通商城和客服工作台的采样率不同？请分别指出依据。'
    : '平时两边的采样率都是 10%，它们依据的规定有什么区别？'
  return <details className={styles.rules} data-knowledge-exclude="">
    <summary>对照这两条规定</summary>
    <div role="group" aria-label="适用时间">
      <button type="button" aria-pressed={!sale} onClick={() => setSale(false)}>平时</button>
      <button type="button" aria-pressed={sale} onClick={() => setSale(true)}>大促期间</button>
    </div>
    <dl aria-live="polite" aria-atomic="true">
      <dt>普通商城 <strong>{sale ? '100%' : '10%'}</strong></dt>
      <dd><span data-applies={!sale}>生产环境默认采样 10%。</span>
        <span data-applies={sale}>大促期间（以运营日历为准）调整为 100%。</span>
        <small>《前端工程规范》</small></dd>
      <dt>客服工作台 <strong>10%</strong></dt>
      <dd>客服工作台的错误上报采样率<span data-applies>不适用大促 100% 规则，固定为 10%。</span>
        <small>《客服中台接口约定》</small></dd>
    </dl>
    {index && <button type="button" onClick={event => {
      const paragraph = event.currentTarget.closest('details')?.previousElementSibling
      if (paragraph instanceof HTMLElement && paragraph.dataset.aju) askInArticle(paragraph, event.currentTarget, question)
    }}>问这处差别</button>}
  </details>
}
