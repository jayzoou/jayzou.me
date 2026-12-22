import { useState } from 'react'
import { ArrowRight, Quote } from 'lucide-react'
import { defaults, question, replay } from '../../shared/ai/ragLab'
import { href } from './course'
import { Cat } from './NightDesk'

export function SourceTrial() {
  const [open, reveal] = useState(false)
  const [wrong, change] = useState(true)
  const result = replay({ ...defaults, k: 2, wrong })
  return <section className="trial">
    <div className="trial-top"><strong><Quote size={17}/>这条引用可信吗？</strong><small>本地模拟</small></div>
    <p>回答末尾有出处。<br/>点开编号，原文说的是同一个时间吗？</p>
    <div className="chat">
      <span className="you">{question}</span>
      <span className="reply"><Cat/><span>{result.answer.split(' [')[0]} <button className="mint" onClick={() => reveal(!open)} aria-expanded={open}>[1]</button></span></span>
      <small>《图书馆指南》</small>
    </div>
    {open && <div className="mini-result">
      {result.hits.map(hit => <small key={hit.n}>[{hit.n}] {hit.content}</small>)}
      <p>{result.supported ? '这次的时间和原文一致。' : '引用指向周日，回答却用了周六的时间。'}</p>
    </div>}
    <button className="outline full" onClick={() => { if (open) change(!wrong); reveal(true) }}>
      {!open ? '打开引用原文' : wrong ? '按原文修正' : '再看错误回答'}
    </button>
    <a className="inline-link" href={href('citations') + '#preview'}>动手给回答加引用 <ArrowRight size={14}/></a>
  </section>
}
