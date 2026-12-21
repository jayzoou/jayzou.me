import { useContext, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Experiment } from '../../js-core/Reading'
import { pairs, puzzles, track } from '../../../../lib/lab/ticket'
import styles from './Intuition.module.css'

const corpus = [
  ['电影票', '信封', '，', '寄给', '芝麻', '。'],
  ['电影票', '信封', '，', '留给', '朋友', '。'],
  ['电影票', '信封', '里', '。'],
  ['电影票', '口袋', '里', '。'],
  ['鲜鱼', '冰箱', '里', '。'],
  ['鲜鱼', '冰箱', '，', '留到', '明天', '。'],
  ['鲜鱼', '冰箱', '，', '关好', '门', '。'],
  ['鲜鱼', '篮子', '里', '。'],
].map(([thing, ...rest]) => ['阿橘', '把', thing, '放进', ...rest])

export function NextPiece() {
  const [cat, setCat] = useState('阿橘')
  const [thing, setThing] = useState('电影票')
  const [pieces, write] = useState<string[]>([])
  const reading = useContext(lessonMode)
  const [mode, setMode] = useState('只看最后一块')
  if (reading === 'read') return <details className="ticket-method">
    <summary>对照八句原文</summary>
    {corpus.map(row => <div key={row.join('')}>{row.join('')}</div>)}
  </details>
  const short = mode === '只看最后一块'
  const masked = mode === '遮住名字'
  const prefix = [cat, '把', thing, '放进', ...pieces]
  const end = pieces[pieces.length - 1] === '。'
  const included = (index: number) => short ? index === prefix.length - 1 : !masked || index !== 0
  const matches = corpus.filter(row => short ? row.includes(prefix[prefix.length - 1]) :
    prefix.every((word, i) => !included(i) || row[i] === word))
  // Each piece occurs at most once per sentence in this small collection.
  const counts = new Map<string, number>()
  if (!end) for (const row of matches) {
    const next = row[short ? row.indexOf(prefix[prefix.length - 1]) + 1 : prefix.length]
    counts.set(next, (counts.get(next) ?? 0) + 1)
  }
  function options(label: string, values: string[], value: string, select: (next: string) => void) {
    return <div className={styles.row} role="group" aria-label={label}>
      {values.map(word => <button type="button" key={word} aria-pressed={word === value}
        onClick={() => { select(word); write([]) }}>{word}</button>)}
    </div>
  }
  return <Experiment>
    <section className={'lesson-panel ' + styles.lab} data-knowledge-exclude aria-label="用八句话接龙">
      <div className={styles.header}><b>接下来放哪儿？</b><small>按样本计数</small></div>
      <div className={styles.picks}>
        {options('谁拿着', ['阿橘', '芝麻'], cat, setCat)}
        {options('拿着什么', ['电影票', '鲜鱼'], thing, setThing)}
      </div>
      {options('用哪部分去找', ['只看最后一块', '看完整开头', '遮住名字'], mode, setMode)}
      <div className={styles.sentence} aria-live="polite">
        {prefix.map((word, i) => <span key={i} data-in={included(i)}>{word}</span>)}
        {!end && <span className={styles.blank}>？</span>}
      </div>
      <div className={styles.note} role="status">
        {end ? '句子写完了。' : !matches.length ? '没找到。八句里没有一句以芝麻开头。试试「遮住名字」。' :
          '亮起的部分匹配了 ' + matches.length + ' 句。' + (masked ? '这里是我们手动忽略了名字。' : '选一块接上去。')}
      </div>
      {!end && matches.length > 0 && <div className={styles.words} role="group" aria-label="下一块">
        {Array.from(counts, ([word, count]) => <button type="button" key={word} onClick={() => write([...pieces, word])}>
          <span>{word}</span><span>{count} / {matches.length}</span>
          <i style={{ width: count * 100 / matches.length + '%' }} />
        </button>)}
      </div>}
      {pieces.length > 0 && <div className={styles.row}>
        <button type="button" onClick={() => write(pieces.slice(0, -1))}>退一块</button>
        <button type="button" onClick={() => write([])}>从头接</button>
      </div>}
      <details className={styles.more}>
        <summary>对照八句原文</summary>
        {corpus.map(row => <div key={row.join('')} data-match={matches.includes(row)}>{row.join('')}</div>)}
      </details>
    </section>
  </Experiment>
}

export function MissingOrder() {
  const [checked, reveal] = useState(false)
  const [choice, choose] = useState<string>()
  return <Experiment>
    <section className={'lesson-panel ' + styles.lab} aria-label="丢失的先后顺序">
      <div className={styles.header}><b>寄存处的两张存根</b><small>虚构记录</small></div>
      <div className={styles.receipts}>
        {[0, 1].map(i => <div key={i}>
          <b>{pairs[i].join(' ⇄ ')}</b>
          <span>{checked ? ['19:08', '19:06'][i] : '时间不详'}</span>
        </div>)}
      </div>
      {!checked && <div className={styles.row} role="group" aria-label="仅凭两张存根能确定吗">
        {['2 号柜', '3 号柜', '无法确定'].map(answer => <button type="button" key={answer}
          aria-pressed={choice === answer} onClick={() => choose(answer)}>{answer}</button>)}
      </div>}
      <div aria-live="polite">
        {choice && <div>{choice === '无法确定' ? '没错，两种顺序都说得通。' : '这个结果有可能。换个顺序再试试。'}</div>}
        {(choice || checked) && puzzles.slice(0, 2).map(({ name, moves }, i) => <div className={styles.path} key={name} data-active={checked && i === 1}>
          <span>先换 {pairs[moves[0]].join('、')} 号柜</span><b>{track(1, moves).join(' → ')}</b>
        </div>)}
        {checked && <div>19:06 先换 2、3 号柜，电影票没动。19:08 才从 1 号柜换到了 2 号柜。</div>}
      </div>
      <button type="button" className={choice ? styles.primary : styles.quiet} aria-pressed={checked} onClick={() => {
        reveal(!checked)
        choose(undefined)
      }}>{checked ? '盖住时间' : '查值班记录'}</button>
    </section>
  </Experiment>
}
