import { Component, createRef, type ReactElement, type ReactNode } from 'react'
import s from './Grammar.module.css'

type Piece = {
  element: HTMLElement
  text: string
  box: DOMRect
  font: string
  color: string
  opacity: string
}

function measure(sentence: HTMLElement, passage: boolean) {
  const selector = passage ? `.${s.sentence}` : `.${s.phrases} > :not(.${s.together}), .${s.together} > *, [data-row]`
  const pieces = Array.from(sentence.querySelectorAll<HTMLElement>(selector), element => {
    const { color, opacity, font } = getComputedStyle(element)
    return { element, text: element.textContent ?? '', box: element.getBoundingClientRect(), color, opacity, font }
  })
  return { pieces, box: sentence.getBoundingClientRect() }
}

// If another click interrupts a fade, continue from the more legible line.
function readNote(note: HTMLElement) {
  const [current, outgoing] = note.children
  const fresh = Number(getComputedStyle(current).opacity)
  const faded = Number(getComputedStyle(outgoing).opacity)
  const visible = faded > fresh ? outgoing : current
  const parts = Array.from(visible.childNodes, node => ({
    tag: node.nodeName === 'STRONG' ? 'strong' : node.nodeName === 'EM' ? 'em' : 'span',
    text: node instanceof HTMLElement ? node.dataset.text ?? node.textContent : node.textContent,
  }))
  return {
    parts,
    text: parts.map(part => part.text).join(''),
    height: note.getBoundingClientRect().height,
    opacity: Math.max(fresh, faded),
    transform: getComputedStyle(visible).transform,
  }
}

type Snapshot = ReturnType<typeof measure> & { note?: ReturnType<typeof readNote> }
const ease = 'cubic-bezier(.4, 0, .2, 1)'
const pace = 1.4
const identity = (piece: Piece) => piece.text.toLowerCase().replace(/[.?,]$/, '')
export type Caption = string | ReactElement
type Props = { children: ReactNode; passage?: number; note?: Caption; slots?: boolean; detail?: ReactNode }

// Only pair words explicitly marked in the caption with a highlighted part of
// this example. In particular, the two “very” buttons have different targets.
function pairedWords(line: Element, note: Element) {
  const words = (node: Element) => ' ' + (node.textContent ?? '').toLowerCase().replace(/[^a-z']+/g, ' ').trim() + ' '
  const gold = line.querySelectorAll('b:not([data-lit="false"]), [data-lit="true"], :scope > :nth-child(2) > [lang="en"]')
  const mint = line.querySelectorAll('span:not([class], [data-lit]), [aria-pressed="true"], :scope > :nth-child(n+3) > [lang="en"]')
  const paired = new Set<Element>()
  for (const term of note.querySelectorAll('strong, em')) {
    const phrase = words(term)
    for (const target of term.tagName === 'STRONG' ? gold : mint) {
      if (words(target).includes(phrase)) {
        paired.add(target)
        paired.add(term)
      }
    }
  }
  return paired
}

// Give the two words room to pass one another before they trade places.
function crossing(x: number, above: boolean): Keyframe[] {
  const height = above ? -.91 : .25
  return Array.from({ length: 7 }, (_, index) => {
    const t = (index + 1) / 8
    const across = (1 + Math.cos(Math.PI * t)) / 2
    const lift = Math.sin(Math.PI * t) ** .65
    return { transform: `translate(${x * across}px, ${height * lift}em)` }
  })
}

// Measure on both sides of the React commit so wrapping, font size and undo all
// use the actual line layout. Only the current sentence is selectable or live.
export default class Sentence extends Component<Props> {
  private line = createRef<HTMLDivElement>()
  private exits = createRef<HTMLDivElement>()
  private note = createRef<HTMLDivElement>()
  private detail = createRef<HTMLDivElement>()
  private animations = new Set<Animation>()

  private stop() {
    this.animations.forEach(animation => animation.cancel())
    this.animations.clear()
    this.exits.current?.replaceChildren()
    this.note.current?.lastElementChild?.replaceChildren()
  }

  componentWillUnmount() {
    this.stop()
  }

  getSnapshotBeforeUpdate(previous: Props) {
    if (this.props.passage !== undefined && previous.passage === this.props.passage) return null
    if (!this.line.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
    const note = this.note.current
    return {
      ...measure(this.line.current, this.props.passage !== undefined),
      note: note && (previous.note !== this.props.note || this.animations.size) ? readNote(note) : undefined,
    }
  }

  componentDidUpdate(before: Props, _state: unknown, previous: Snapshot | null) {
    this.stop()
    const line = this.line.current
    const exits = this.exits.current
    if (!previous || !line || !exits) return
    const passage = this.props.passage !== undefined
    const current = measure(line, passage)
    const play = (element: Element, frames: Keyframe[], duration: number, delay = 0) => {
      const animation = element.animate(frames, { duration: duration * pace, delay: delay * pace, easing: ease, fill: 'backwards' })
      this.animations.add(animation)
      animation.addEventListener('finish', () => this.animations.delete(animation), { once: true })
      return animation
    }

    // Match in reading order, including the two different occurrences of “that”.
    const removed = [...previous.pieces]
    const pairs = current.pieces.map(piece => {
      const index = removed.findIndex(old => identity(old) === identity(piece))
      return { ...piece, old: index === -1 ? undefined : removed.splice(index, 1)[0] }
    })
    const delay = removed.length ? 460 : 0
    const swapping = pairs.some(({ old, box, element }) => old && element.hasAttribute('data-move') &&
      Math.abs(old.box.top - box.top) < 1 && Math.abs(old.box.left - box.left) > 1)
    const travel = swapping ? 1020 : 840
    const merging = previous.pieces.length > current.pieces.length
    // On expansion, wait for the retained words to clear the incoming text.
    const moving = pairs.some(({ old, box }) => old &&
      (Math.abs(old.box.left - box.left) > 1 || Math.abs(old.box.top - box.top) > 1))
    const reveal = moving ? delay + travel * .7 : delay
    // Match the caption to the incoming phrase, or to the movement/highlight
    // itself when no words are added. Both follow the same animation timeline.
    const arrival = pairs.some(pair => !pair.old) ? Math.max(260, reveal) : delay + 280
    const note = this.note.current
    const explain = (element: Element) => play(element, [
      { opacity: 0, transform: 'translateY(.38em)' }, { opacity: 1, transform: 'none' },
    ], 820, arrival)
    const highlight = (sentence: Element, caption: Element) => {
      for (const word of pairedWords(sentence, caption)) {
        play(word, [
          { textShadow: '0 0 0 transparent', backgroundSize: '0% 25%' },
          { textShadow: '0 0 .55em color-mix(in srgb, currentColor 54%, transparent)', backgroundSize: '100% 25%', offset: .55 },
          { textShadow: '0 0 0 transparent', backgroundSize: '100% 0%' },
        ], 1300, arrival)
      }
    }
    if (this.detail.current && this.props.note !== before.note) {
      explain(this.detail.current)
    }
    if (previous.note && note) {
      const [incoming, outgoing] = note.children
      const old = previous.note
      const height = note.getBoundingClientRect().height
      if (old.height !== height) {
        play(note, [{ height: old.height + 'px' }, { height: height + 'px' }], 680, Math.max(0, arrival - 220))
      }
      if (old.text !== incoming.textContent) {
        // Preserve the outgoing colours without adding a second copy to the live text.
        for (const part of old.parts) {
          const copy = document.createElement(part.tag)
          copy.dataset.text = part.text ?? ''
          outgoing.append(copy)
        }
        play(outgoing, [{ opacity: old.opacity, transform: old.transform }, { opacity: 0, transform: 'translateY(-.28em)' }],
          500, Math.max(0, arrival - 195)).onfinish = () => outgoing.replaceChildren()
        explain(incoming)
        highlight(line, incoming)
      } else if (old.opacity < 1) {
        play(incoming, [{ opacity: old.opacity, transform: old.transform }, { opacity: 1, transform: 'none' }], 560)
      }
    }
    if (previous.box.height !== current.box.height) {
      play(line, [{ height: previous.box.height + 'px' }, { height: current.box.height + 'px' }], travel, delay)
    }

    for (const { text, box, color, opacity, font } of removed) {
      const ghost = document.createElement('div')
      ghost.dataset.text = text
      Object.assign(ghost.style, { color, font, width: box.width + 'px',
        left: box.left - current.box.left + 'px', top: box.top - current.box.top + 'px' })
      exits.append(ghost)
      play(ghost, [{ opacity, color }, { opacity: Number(opacity) * .88, color: 'var(--mint)', offset: .42 },
        { opacity: 0, color: 'var(--mint)', transform: 'translateY(-.16em)' }], 700)
        .onfinish = () => ghost.remove()
    }

    if (passage) {
      for (const caption of line.querySelectorAll(`.${s.note}`)) {
        explain(caption)
        if (caption.previousElementSibling) highlight(caption.previousElementSibling, caption)
      }
    }

    for (const { element, old, box, color } of pairs) {
      if (!old) {
        play(element, [{ opacity: 0, transform: 'translateY(.2em)' }, { opacity: 1, transform: 'none' }], 660, reveal)
        continue
      }
      const x = old.box.left - box.left
      const y = old.box.top - box.top
      const period = element.querySelector<HTMLElement>(`.${s.period}`)
      if (period && !old.text.endsWith('.')) play(period, [{ opacity: 0 }, { opacity: 1 }], 280, delay)
      if (x || y || old.opacity !== '1') {
        const frames: Keyframe[] = [{ transform: `translate(${x}px, ${y}px)`, opacity: old.opacity }]
        if (swapping && Math.abs(y) < 1 && Math.abs(x) > 1) {
          frames.push(...crossing(x, element.hasAttribute('data-move')))
        } else if (Math.abs(y) > 5) {
          // Leave room for the next line before bringing the two lines together.
          const horizontal = merging ? .02 : .98
          frames.push({ transform: `translate(${x * horizontal}px, ${y * (1 - horizontal)}px)` })
        }
        frames.push({ transform: 'none', opacity: 1 })
        play(element, frames, travel, delay)
      }
      if (old.color !== color) play(element, [{ color: old.color }, { color }], 760, delay / 2)
    }
  }

  render() {
    const passage = this.props.passage !== undefined
    const { slots, note } = this.props
    return <>
      <div ref={this.line} className={passage ? s.passage : slots ? s.slots : s.sentence} lang={passage || slots ? undefined : 'en'}>
        {this.props.children}
        <div ref={this.exits} className={s.exits} aria-hidden="true" />
      </div>
      {note !== undefined && <div ref={this.note} className={s.note}>
        <span>{note}</span>
        <span aria-hidden="true" />
      </div>}
      {this.props.detail && <div ref={this.detail}>{this.props.detail}</div>}
    </>
  }
}
