import { useContext, useEffect, useRef, useState } from 'react'
import { catActions, deskCatPath, isCatResult, visitorPattern, type CatAction, type CatResult } from '../../shared/deskCat'
import { isPrivateChat } from './ai/chatPrivacy'
import { apiUrl } from './apiUrl'
import { ExploreActive } from './explore/entry'

const visitorKey = 'jay-desk-cat-v1'
const replies = { pet: ['呼噜呼噜～', '嗯，就是这里～'], feed: ['啊呜，好香！', '再来一条，喵！'] }
const hints = { pet: '摸摸我的头？', feed: '有小鱼干吗？' }

function countReply({ action, count, firstTime }: CatResult) {
  if (firstTime) return action === 'pet'
    ? `你是第 ${count} 个摸摸我的人噢～`
    : `你是第 ${count} 个送我小鱼干的人噢～`
  return action === 'pet'
    ? `加上你，有 ${count} 个人摸过我啦～`
    : `加上你，有 ${count} 个人送过我小鱼干啦～`
}

function visitor() {
  const saved = localStorage.getItem(visitorKey)
  if (saved && visitorPattern.test(saved)) return saved
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(visitorKey, id)
  return id
}

async function record(action: CatAction, signal: AbortSignal) {
  if (isPrivateChat()) return
  // Serialize first use across tabs when Web Locks are available.
  const visitorId = navigator.locks ? await navigator.locks.request(visitorKey, { signal }, visitor) : visitor()
  const response = await fetch(apiUrl(deskCatPath), {
    method: 'POST', credentials: 'omit', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, visitorId }),
  })
  if (!response.ok) return
  const data: unknown = await response.json()
  if (isCatResult(data, action)) return data
}

function useInvitation(paused: boolean) {
  const target = useRef<HTMLDivElement>(null)
  const shown = useRef(0)
  const [hint, setHint] = useState<CatAction>()
  useEffect(() => {
    const element = target.current
    if (!element || paused || shown.current >= catActions.length) return
    let visible = false
    let timer: number
    let hide: number
    function clear() {
      window.clearTimeout(timer)
      window.clearTimeout(hide)
      setHint(undefined)
    }
    function invite() {
      if (!visible || document.hidden) return
      setHint(catActions[shown.current++])
      hide = window.setTimeout(() => setHint(undefined), 2600)
      if (shown.current < catActions.length) timer = window.setTimeout(invite, 20_000)
    }
    function schedule() {
      clear()
      if (visible && !document.hidden && shown.current < catActions.length) {
        timer = window.setTimeout(invite, shown.current ? 20_000 : 4000)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .75
      schedule()
    }, { threshold: .75 })
    observer.observe(element)
    document.addEventListener('visibilitychange', schedule)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', schedule)
      clear()
    }
  }, [paused])
  return { target, hint: paused ? undefined : hint }
}

export type CatMood = CatAction | 'chewing' | 'happy'

export function useCatInteraction(pauseHints: boolean) {
  const exploring = useContext(ExploreActive)
  const [turn, setTurn] = useState<{ action: CatAction }>()
  const [mood, setMood] = useState<CatMood>()
  const [message, setMessage] = useState('')
  const { target, hint } = useInvitation(pauseHints || exploring || !!turn)
  const times = useRef({ pet: 0, feed: 0 })
  const playing = !!mood && mood !== 'happy'

  function play(action: CatAction) {
    if (playing) return
    const options = replies[action]
    const reply = options[times.current[action]++ % options.length]
    setMood(action)
    setMessage(reply)
    setTurn({ action })
  }

  useEffect(() => {
    if (!turn) return
    const { action } = turn
    const controller = new AbortController()
    const { signal } = controller
    const chew = action === 'feed' ? window.setTimeout(() => setMood('chewing'), 550) : undefined
    const finish = window.setTimeout(() => setMood('happy'), 1200)
    const resume = window.setTimeout(() => setMood(undefined), 1700)
    const deadline = window.setTimeout(() => controller.abort(), 2600)
    let hide = window.setTimeout(() => setMessage(''), 2600)
    let reveal: number | undefined
    const started = performance.now()
    // Storage and network failures leave just the local reply. Never estimate a total.
    void record(action, signal).then(result => {
      if (signal.aborted || !result) return
      window.clearTimeout(deadline)
      window.clearTimeout(hide)
      reveal = window.setTimeout(() => {
        setMessage(countReply(result))
        hide = window.setTimeout(() => setMessage(''), 2800)
      }, Math.max(0, 1200 - (performance.now() - started)))
    }).catch(() => {})
    return () => {
      controller.abort()
      for (const timer of [chew, finish, resume, deadline, reveal, hide]) window.clearTimeout(timer)
    }
  }, [turn])

  const active = playing ? turn?.action : hint
  return { target, hint, mood, active, playing, play, message: hint ? hints[hint] : message }
}
