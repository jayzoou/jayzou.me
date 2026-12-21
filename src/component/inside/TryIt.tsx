import { useContext, useId } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FlaskConical, MousePointerClick, PackageOpen } from 'lucide-react'
import { ExploreActive, ExploreEntry } from '../../lib/explore/entry'
import type { Shared } from '../../lib/explore/share'
import { locations, type Destination } from './inventory'

const icons = { 原文实验: FlaskConical, 拆开看看: PackageOpen, 站内功能: MousePointerClick }

type Props = {
  target: Destination
  className: string
  action?: string
  seed?: Shared<'feature'>
}

export default function TryIt({ target, className, action, seed }: Props) {
  const open = useContext(ExploreEntry)
  const active = useContext(ExploreActive)
  const id = useId()
  const props = { className, 'aria-labelledby': id, 'aria-describedby': id + '-hint' }
  const Icon = icons[target.kind]
  const content = <>
    <Icon size={19} aria-hidden/>
    <span id={id}><b>{target.kind}</b> {action ?? target.title}</span>
    <ArrowRight size={17} aria-hidden/>
    <span id={id + '-hint'} className={action ? 'sr-only' : undefined}>{target.hint}</span>
  </>
  if (target.kind !== '拆开看看') {
    const state = target.kind === '原文实验' ? { experimentHint: target.hint, fromIndex: !action } : target.kind === '站内功能' && target.study ? { showStudy: true } : undefined
    return <Link {...props} to={target.to} state={state}>{content}</Link>
  }
  if (target.panel === 'reply' || target.panel === 'highlight') {
    const page = target.panel === 'reply' ? locations.ask : locations.js
    return <Link {...props} to={page + '#explore=' + target.panel} state={{ insideHint: target.hint }}>{content}</Link>
  }
  return <button {...props} type="button" aria-disabled={active} onClick={event => {
    if (active) return
    const trigger = event.currentTarget
    if (target.panel === 'guide') return open(trigger, undefined, { kind: 'guide', goal: '' })
    if (target.panel === 'list') return open(trigger, undefined, { kind: 'list' })
    const feature = target.panel === 'cat' ? 'interactive-cat' : 'skill-connections'
    open(trigger, undefined, seed?.feature === feature ? { kind: 'experiment', seed } : { kind: 'feature', feature })
  }}>{content}</button>
}
