import { useEffect, useState } from 'react'
import type { CatAction } from '../../shared/deskCat'
import { playDuration } from './catMotion'
import type { Micro } from './useDeskMotion'

export const yardLabels = {
  ball: '拨小球', leaf: '扑落叶', catch: '够蝴蝶', roll: '草地打滚', chase: '追小球',
} as const

export const microLabels = {
  blink: '慢眨眼', wash: '舔爪洗脸', loaf: '揣手手', tip: '摆尾尖', left: '左耳轻转', right: '右耳轻转',
  dream: '睡梦轻动', knead: '软垫踩奶', glint: '追光点', butterfly: '看窗蝶', pencil: '拨铅笔', yawn: '打哈欠',
} satisfies Record<Micro, string>

// Local previews play the same reactions without registering visits.
export function usePreviewMood() {
  const [mood, setMood] = useState<CatAction>()
  useEffect(() => {
    if (!mood) return
    const timer = window.setTimeout(() => setMood(undefined), playDuration)
    return () => window.clearTimeout(timer)
  }, [mood])

  return [mood, setMood] as const
}
