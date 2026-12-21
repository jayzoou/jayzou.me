import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Columns2, Image as ImageIcon, Smartphone } from 'lucide-react'
import { getArticle } from '../../content/catalog'
import pipeline from '../../../pages/posts/frontend/assets/render-pipeline.svg'
import timing from '../../../pages/posts/frontend/assets/defer-async.svg'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import c from './Details.module.css'

const articlePath = '/posts/frontend/rendering'
const sections = [
  { id: 'heading-20', label: '渲染流程', title: '从请求到屏幕的渲染流程图', image: pipeline,
    alt: 'HTML 和 CSS 进入渲染流水线', text: '先顺着图里的 HTML 和 CSS 看它们在哪里碰头。' },
  { id: 'heading-14', label: '脚本时序', title: 'defer 和 async 谁保证执行顺序？', image: timing,
    alt: '脚本下载与执行的时序', text: '下载可以和解析重叠，执行经典脚本却会占用主线程。' },
]

export default function Layout(props: ExampleProps) {
  const { topic, choose } = props
  const [narrow, resize] = useState(false)
  const [index, select] = useState(0)
  const [loaded, load] = useState(true)
  const [reserve, hold] = useState(true)
  const chapter = sections[index]
  const toggle = () => { choose('images'); load(!loaded) }
  return <Scene {...props} hint="换一节，试试图片加载前后的排版"
    controls={topic.id === 'images' ? <div className={s.switcher}>{['保留占位', '取消占位'].map((label,i) =>
      <button type="button" key={label} aria-pressed={reserve === !i} onClick={() => { hold(!i); load(false) }}>{label}</button>)}</div>
      : <Link className={s.action} to={articlePath + '/?mode=read#' + chapter.id}>去原文读这一节 →</Link>}>
    <div className={s.mast}><strong>{getArticle(articlePath)?.title}</strong>
      <button className={c.small} {...pin('responsive', props)} onClick={() => { choose('responsive'); resize(!narrow) }}>
        {narrow ? <><Columns2 size={15} aria-hidden/>展开</> : <><Smartphone size={15} aria-hidden/>收窄</>}
      </button>
    </div>
    <div className={c.body}>
      <div className={c.reader} data-narrow={narrow}>
        <div className={c.columns}>
          <div className={c.sections} data-pin="reading" data-selected={topic.id === 'reading'}>
            <small>目录</small>
            {sections.map((item,i) => <button key={item.id} type="button" aria-pressed={index === i}
              onClick={() => { choose('reading'); select(i); load(true) }}>{item.label}</button>)}
          </div>
          <div className={c.article}>
            <h2>{chapter.title}</h2>
            <button {...pin('images', props)} className={c.picture} onClick={toggle}>
              {loaded ? <img src={chapter.image} alt={chapter.alt} width="1200" height="760"/> :
                reserve && <span className={c.placeholder}><ImageIcon size={21} aria-hidden/>1200 × 760</span>}
              <small>{loaded ? '模拟图片未加载' : '加载图片'} · {reserve ? '已占位' : '无占位'}</small>
            </button>
            <p>{chapter.text}</p>
          </div>
        </div>
      </div>
    </div>
  </Scene>
}
