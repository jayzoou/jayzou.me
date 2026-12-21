import { useEffect, useState } from 'react'
import type { CatMood } from './useCatInteraction'
import type { Micro } from './useDeskMotion'

export const microLabels = {
  blink: '慢眨眼', wash: '舔爪洗脸', loaf: '揣手手', tip: '摆尾尖', left: '左耳轻转', right: '右耳轻转',
  dream: '睡梦轻动', knead: '软垫踩奶', glint: '追光点', butterfly: '看窗蝶', pencil: '拨铅笔',
} satisfies Record<Micro, string>

// Local previews play the same reactions without registering visits.
export function usePreviewMood() {
  const [mood, setMood] = useState<CatMood>()
  useEffect(() => {
    if (!mood) return
    const timer = mood === 'feed' ? window.setTimeout(() => setMood('chewing'), 550)
      : mood === 'happy' ? window.setTimeout(() => setMood(undefined), 500)
      : window.setTimeout(() => setMood('happy'), mood === 'chewing' ? 650 : 1200)
    return () => window.clearTimeout(timer)
  }, [mood])

  return [mood, setMood] as const
}
