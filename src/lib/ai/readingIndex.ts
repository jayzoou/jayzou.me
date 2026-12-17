import { createContext, useEffect, useState } from 'react'
import type { Source } from '../../../shared/ai/contracts'
import { getArticle } from '../../content/catalog'

type Index = { version: string; anchors: Record<string, string[]> }
export const ReadingIndex = createContext<Index | null | undefined>(undefined)

function validIndex(value: unknown): value is Index {
  return !!value && typeof value === 'object' && 'version' in value && typeof value.version === 'string'
    && 'anchors' in value && !!value.anchors && typeof value.anchors === 'object'
    && Object.values(value.anchors).every(ids => Array.isArray(ids) && ids.every(id => typeof id === 'string'))
}

// Fetch only public IDs, never article bodies. Old saved cards may refer to another deployment.
export function useReadingIndex(needed: boolean) {
  const [index, setIndex] = useState<Index | null>()
  useEffect(() => {
    if (!needed || index) return
    const controller = new AbortController()
    void fetch(import.meta.env.DEV ? '/dist/reading-index.json' : '/reading-index.json', { cache: 'no-cache', signal: controller.signal })
      .then(response => response.json())
      .then((value: unknown) => { if (!controller.signal.aborted) setIndex(validIndex(value) ? value : null) })
      .catch(() => { if (!controller.signal.aborted) setIndex(null) })
    return () => controller.abort()
  }, [needed, index])
  return index
}

export function publicSource(source: Source, index?: Index | null) {
  return !!index && (!source.version || source.version === index.version)
    && getArticle(source.path)?.status === 'published' && index.anchors[source.path]?.includes(source.anchor)
}
