import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { DailyMood } from '../../shared/activity'
import { catActions, deskCatPath, isCatResult, visitorPattern, type CatAction, type CatResult } from '../../shared/deskCat'
import { moodHint, type CatHint, type CatLine, type WorkMood } from '../content/catMood'
import { isPrivateChat } from './ai/chatPrivacy'
import { apiUrl } from './apiUrl'
import { nextGreeting } from './catGreeting'
import { ExploreActive } from './explore/entry'
import { playDuration } from './catMotion'
import { useDeskVisibility } from './useDeskMotion'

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

// The reply belongs to the line the visitor saw, even if the desk has since changed.
export function useCatReply() {
  const recent = useRef<{ line: CatLine; until: number } | undefined>(undefined)
  const remember = useCallback((line?: CatLine) => {
    recent.current = line && { line, until: performance.now() + 12_000 }
  }, [])
  function answer(action: CatAction) {
    const last = recent.current
    recent.current = undefined
    if (last && performance.now() < last.until) return last.line[action]
  }
  return { remember, answer }
}

function useInvitation(paused: boolean, outside: boolean, daily?: DailyMood, work?: WorkMood) {
  const shown = useRef(0)
  const { remember, answer } = useCatReply()
  const [hint, setHint] = useState<{ action: CatAction; pose: CatHint; text: string }>()
  useEffect(() => {
    if (paused || shown.current >= catActions.length) return
    let timer: number
    let hide: number
    function clear() {
      window.clearTimeout(timer)
      window.clearTimeout(hide)
      setHint(undefined)
    }
    function invite() {
      if (document.hidden) return
      const greeting = nextGreeting(daily, work)
      if (greeting) {
        // A story replaces all remaining invitations, even if another milestone follows.
        shown.current = catActions.length
        const { mood, action, line } = greeting
        remember(line)
        setHint({ action, pose: moodHint(mood), text: line.text })
      } else {
        const action = catActions[shown.current++]
        setHint({ action, pose: action, text: hints[action] })
      }
      hide = window.setTimeout(() => setHint(undefined), greeting ? 4000 : 2600)
      if (shown.current < catActions.length) timer = window.setTimeout(invite, 30_000)
    }
    timer = window.setTimeout(invite, shown.current ? 30_000 : outside ? 9000 : daily || work ? 5000 : 4000)
    return clear
  }, [paused, outside, daily, work, remember])
  return { invitation: paused ? undefined : hint, answer }
}

export function useCatInteraction(pauseHints: boolean, outside: boolean, daily?: DailyMood, work?: WorkMood) {
  const exploring = useContext(ExploreActive)
  const [turn, setTurn] = useState<{ action: CatAction; personal: boolean }>()
  const [mood, setMood] = useState<CatAction>()
  const [message, setMessage] = useState('')
  const { target, visibility } = useDeskVisibility()
  const paused = visibility === 'hidden' || exploring
  const { invitation, answer } = useInvitation(pauseHints || exploring || !!turn || visibility !== 'visible', outside, daily, work)
  const times = useRef({ pet: 0, feed: 0 })
  const playing = !!mood

  function play(action: CatAction) {
    if (playing) return
    const options = replies[action]
    const reply = answer(action)
    setMood(action)
    setMessage(reply ?? options[times.current[action]++ % options.length])
    setTurn({ action, personal: !!reply })
  }

  useEffect(() => {
    if (!turn) return
    const { action } = turn
    const controller = new AbortController()
    const { signal } = controller
    const finish = window.setTimeout(() => setMood(undefined), playDuration)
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
      }, Math.max(0, (turn.personal ? 2600 : playDuration - 300) - (performance.now() - started)))
    }).catch(() => {})
    return () => {
      controller.abort()
      for (const timer of [finish, deadline, reveal, hide]) window.clearTimeout(timer)
    }
  }, [turn])

  const active = playing ? turn?.action : invitation?.action
  return { target, paused, hint: invitation?.pose, mood, active, playing, play, message: invitation?.text ?? message }
}
