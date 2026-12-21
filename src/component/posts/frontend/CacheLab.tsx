import { useState } from 'react'
import { Database, Server } from 'lucide-react'
import { Lab, Pick, Slider } from './Lab'
import styles from './CacheLab.module.css'

const versions = ['仍是 12 元', '改成 15 元'] as const
const lifetime = 60

export function CacheLab() {
  const [age, setAge] = useState(59)
  const [version, setVersion] = useState<typeof versions[number]>(versions[0])
  const changed = version === versions[1]
  const fresh = age < lifetime
  const price = fresh || !changed ? 12 : 15
  const response = fresh ? '没有网络请求' : changed ? '200 · 新正文' : '304 · 无正文'
  const reason = fresh
    ? changed ? '还在新鲜期。浏览器没有联系服务器，读到的仍是旧价格。' : '还在新鲜期。浏览器直接用了本地的价格。'
    : changed ? '版本不同。服务器送回新价格，浏览器用 v2 更新本地副本。' : '版本相同。304 没有正文，价格从本地副本中读取。'

  return <Lab title="第二次取价格" kind="HTTP 缓存推演">
    <small>每次都从同一份副本开始推演，初始价格 12 元，max-age=60。</small>
    <div className="br-status">把服务器价格改成 15 元，对比第 59 秒和第 60 秒。
      再停在第 60 秒，看看服务器一直没改价的情况。</div>
    <Pick label="服务器上的价格" options={versions} value={version} onPick={setVersion} />
    <Slider label="经过时间" min={1} max={90} value={age} unit=" 秒" change={setAge} />
    <div className={styles.boundary}>
      <button type="button" onClick={() => setAge(59)}>跳到第 59 秒</button>
      <button type="button" onClick={() => setAge(60)}>跳到第 60 秒</button>
    </div>
    <div className={styles.route} data-local={fresh}>
      <div className={styles.node}><Database aria-hidden size={20} />本地原有<b>¥12 · v1</b></div>
      <div className={styles.wire}>
        {fresh ? <span>{response}</span> : <>
          <span>If-None-Match: "v1"</span>
          <i aria-hidden />
          <i aria-hidden />
          <span>{response}</span>
        </>}
      </div>
      <div className={styles.node}><Server aria-hidden size={20} />服务器<b>{changed ? '¥15 · v2' : '¥12 · v1'}</b></div>
    </div>
    <div className={styles.result} role="status" aria-atomic="true">
      <strong>页面读到 {price} 元</strong>
      <span>{reason}</span>
    </div>
  </Lab>
}
