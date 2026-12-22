import { useEffect, useState } from 'react'
import { learnOrigin } from './learnOrigin'

export function useLearnOrigin() {
  const [origin, setOrigin] = useState('')
  useEffect(() => {
    setOrigin(learnOrigin(location.hostname, import.meta.env.VITE_LEARN_ORIGIN))
  }, [])
  return origin
}
