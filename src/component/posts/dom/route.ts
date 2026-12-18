import { useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { topic } from '../click/replay'

export type WalkMode = 'inspect' | 'dfs' | 'bfs'
export type Selection = { amount: number; mode: WalkMode; step: number }

function encode({ amount, mode, step }: Selection) {
  return ['soda', amount, mode, step].join('.')
}

export function sodaLink(to: 'tree' | 'click', selection: Selection) {
  return to === 'tree' ? '/posts/algorithm/tree/?dom=' + encode(selection) + '#heading-1'
    : topic + '?dom=' + encode(selection) + '#heading-5'
}

// Save this stop on the current entry, without creating history for every step.
export function rememberVisit(source: 'tree' | 'click' | 'article', selection: Selection) {
  const url = new URL(window.location.href)
  url.searchParams.set('dom', source === 'article' ? 'article' : encode(selection))
  url.hash = source === 'click' ? 'heading-5' : 'heading-1'
  window.history.replaceState(window.history.state, '', url)
}

// Only public choices travel between pages. Rebuild the tree from the new page.
function readSelection(search: string): Selection | 'article' | undefined {
  const value = new URLSearchParams(search).get('dom')
  if (value === 'article') return 'article'
  const match = /^soda\.([1-9]\d?)\.(inspect|dfs|bfs)\.([0-4])$/.exec(value ?? '')
  if (!match) return
  const [, amount, mode, step] = match
  if (mode === 'inspect' || mode === 'dfs' || mode === 'bfs') {
    return { amount: Number(amount), mode, step: mode === 'inspect' && step === '0' ? 3 : Number(step) }
  }
}

export function useDomEntry() {
  const { search } = useLocation()
  const [entry, set] = useState<ReturnType<typeof readSelection>>()
  useLayoutEffect(() => set(readSelection(search)), [search])
  return entry
}
