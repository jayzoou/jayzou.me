import { useState } from 'react'
import '../../lab/lab.css'
import styles from './EvidenceVotes.module.css'

const judges = 12

export default function EvidenceVotes() {
  const [groups, setGroups] = useState(1)
  // Each independent group contributes once, no matter how many judges copy its vote.
  const odds = (0.2 / 0.8) * (0.6 / 0.4) ** groups
  const probability = (100 * odds / (1 + odds)).toFixed(1)
  const groupSizes = Array.from({ length: groups }, (_, i) =>
    Math.floor(judges / groups) + Number(i < judges % groups))

  return <section className={`lesson-panel ${styles.panel}`} aria-label="12 张票的独立性实验" data-knowledge-exclude>
    <strong>试试把 12 张票分成几组</strong>
    <div>每组只做一次判断，组内所有人照着投。组与组之间独立，每组投 A 的概率仍是题里的 60% 或 40%。</div>
    <div className={styles.votes} aria-hidden="true">
      {groupSizes.map((size, i) =>
        <span key={i} style={{ gridColumn: `span ${size}` }}>
          {Array.from({ length: size }, (_, j) => <b key={j}>A</b>)}
        </span>)}
    </div>
    <output className={styles.result}>
      <span>{groups} 组，选 {odds > 1 ? 'A' : 'B'}</span>
      <span>A 胜率 <strong>{probability}%</strong></span>
    </output>
    <input type="range" min={1} max={judges} value={groups} aria-label="独立判断的小组数量"
      aria-valuetext={`${groups} 组`} onChange={event => setGroups(event.currentTarget.valueAsNumber)} />
    <div className={styles.choices}>
      {[1, 3, 4, 12].map(n => <button type="button" key={n} aria-pressed={groups === n}
        onClick={() => setGroups(n)}>{n} 组</button>)}
    </div>
    <div>{groups === 1 ? '12 人共用一份判断，只有第一票增加了信息。'
      : groups === 3 ? '3 份意见还不够让 A 反超。试试 4 组。'
      : groups === 4 ? '多了第 4 份独立意见，A 的胜率刚刚超过一半。'
      : groups === judges ? '每个人都独立判断。题面没有保证这个条件成立。'
      : `12 张票合起来，提供了 ${groups} 份独立意见。`}</div>
  </section>
}
