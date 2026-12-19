import { Component, createRef, type ReactNode } from 'react'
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
  const selector = passage ? `.${s.sentence}` : `.${s.phrases} > :not(.${s.together}), .${s.together} > *`
  const pieces = Array.from(sentence.querySelectorAll<HTMLElement>(selector), element => {
    const { color, opacity, font } = getComputedStyle(element)
    return { element, text: element.textContent ?? '', box: element.getBoundingClientRect(), color, opacity, font }
  })
  return { pieces, box: sentence.getBoundingClientRect() }
}

type Snapshot = ReturnType<typeof measure>
const ease = 'cubic-bezier(.4, 0, .2, 1)'
const identity = (piece: Piece) => piece.text.toLowerCase().replace(/[.?,]$/, '')
type Props = { children: ReactNode; passage?: number }

// Measure on both sides of the React commit so wrapping, font size and undo all
// use the actual line layout. Only the current sentence is selectable or live.
export default class Sentence extends Component<Props> {
  private line = createRef<HTMLDivElement>()
  private exits = createRef<HTMLDivElement>()
  private animations = new Set<Animation>()

  private stop() {
    this.animations.forEach(animation => animation.cancel())
    this.animations.clear()
    this.exits.current?.replaceChildren()
  }

  componentWillUnmount() {
    this.stop()
  }

  getSnapshotBeforeUpdate(previous: Props) {
    if (this.props.passage !== undefined && previous.passage === this.props.passage) return null
    if (!this.line.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
    return measure(this.line.current, this.props.passage !== undefined)
  }

  componentDidUpdate(_props: unknown, _state: unknown, previous: Snapshot | null) {
    this.stop()
    const line = this.line.current
    const exits = this.exits.current
    if (!previous || !line || !exits) return
    const passage = this.props.passage !== undefined
    const current = measure(line, passage)
    const play = (element: HTMLElement, frames: Keyframe[], duration: number, delay = 0) => {
      const animation = element.animate(frames, { duration, delay, easing: ease, fill: 'backwards' })
      this.animations.add(animation)
      animation.addEventListener('finish', () => this.animations.delete(animation), { once: true })
      return animation
    }

    if (!previous.pieces.length || !current.pieces.length) return

    // Match in reading order, including the two different occurrences of “that”.
    const removed = [...previous.pieces]
    const pairs = current.pieces.map(piece => {
      const index = removed.findIndex(old => identity(old) === identity(piece))
      return { ...piece, old: index === -1 ? undefined : removed.splice(index, 1)[0] }
    })
    const delay = removed.length ? 460 : 0
    const travel = 600
    const merging = previous.pieces.length > current.pieces.length
    // On expansion, wait for the retained words to clear the incoming text.
    const moving = pairs.some(({ old, box }) => old &&
      (Math.abs(old.box.left - box.left) > 1 || Math.abs(old.box.top - box.top) > 1))
    const reveal = moving ? delay + travel * .75 : delay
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
      for (const note of line.querySelectorAll<HTMLElement>(`.${s.note}`)) {
        play(note, [{ opacity: 0 }, { opacity: 1 }], 440, delay)
      }
    }

    for (const { element, old, box, color } of pairs) {
      if (!old) {
        play(element, [{ opacity: 0, transform: 'translateY(.2em)' }, { opacity: 1, transform: 'none' }], 380, reveal)
        continue
      }
      const x = old.box.left - box.left
      const y = old.box.top - box.top
      const period = element.querySelector<HTMLElement>(`.${s.period}`)
      if (period && !old.text.endsWith('.')) play(period, [{ opacity: 0 }, { opacity: 1 }], 280, delay)
      if (x || y || old.opacity !== '1') {
        const frames: Keyframe[] = [{ transform: `translate(${x}px, ${y}px)`, opacity: old.opacity }]
        if (element.hasAttribute('data-move') && Math.abs(y) < 1) {
          frames.push({ transform: `translate(${x / 2}px, -.85em)` })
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
    return <div ref={this.line} className={passage ? s.passage : s.sentence} lang={passage ? undefined : 'en'}>
      {this.props.children}
      <div ref={this.exits} className={s.exits} aria-hidden="true" />
    </div>
  }
}
