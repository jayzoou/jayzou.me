import { Component, createRef, type ReactNode } from 'react'

interface Props {
  pose: string
  paused?: boolean
  children: ReactNode
}

type Frame = { part: SVGGElement; transform: string; rotate: string; translate: string; scale: string }

// Read the displayed pose before React replaces the CSS animations. A single
// starting keyframe blends into the new, still-running animation. A second
// interruption starts from the blended frame, never from a fixed idle pose.
export default class CatMotion extends Component<Props> {
  private body = createRef<SVGGElement>()
  private blends: Animation[] = []

  private motion?: MediaQueryList
  private cancel = () => {
    for (const blend of this.blends) blend.cancel()
    this.blends = []
  }

  componentDidMount() {
    this.motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    this.motion.addEventListener('change', this.cancel)
  }

  componentWillUnmount() {
    this.motion?.removeEventListener('change', this.cancel)
    this.cancel()
  }

  getSnapshotBeforeUpdate(previous: Props): Frame[] {
    const body = this.body.current
    if (!body || previous.paused || this.props.paused || previous.pose === this.props.pose || document.hidden || !this.motion?.matches) return []
    return Array.from(body.querySelectorAll<SVGGElement>('[data-joint]'), part => {
      const { transform, rotate, translate, scale } = getComputedStyle(part)
      return { part, transform, rotate, translate, scale }
    })
  }

  componentDidUpdate(_previous: Props, _state: unknown, frames: Frame[]) {
    if (this.props.paused) return this.cancel()
    if (!frames.length) return
    this.cancel()
    // Finish all style reads before installing the first effect.
    const changed = frames.filter(({ part, transform, rotate, translate, scale }) => {
      const style = getComputedStyle(part)
      return style.transform !== transform || style.rotate !== rotate || style.translate !== translate || style.scale !== scale
    })
    for (const { part, transform, rotate, translate, scale } of changed) {
      if (!part.isConnected) continue
      const blend = part.animate([{ transform, rotate, translate, scale, offset: 0 }], {
        duration: 220, easing: 'ease-out',
      })
      this.blends.push(blend)
    }
  }

  render() {
    return <g ref={this.body} data-rig="">{this.props.children}</g>
  }
}
