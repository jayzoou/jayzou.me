export const eyes = { left: 22, right: 42, y: 32 }
export const catDefaults = { radius: 3.2, rotation: 8, shift: 1.8 }

export function lookAt(mx: number, my: number, settings = catDefaults) {
  function pupil(x: number) {
    const dx = mx - x
    const dy = my - eyes.y
    const distance = Math.hypot(dx, dy)
    const scale = Math.min(distance, settings.radius) / (distance || 1)
    return { x: x + dx * scale, y: eyes.y + dy * scale }
  }
  const dx = mx - 32
  const dy = my - 36
  const distance = Math.hypot(dx, dy)
  const scale = Math.min(distance / 80, 1) / (distance || 1)
  return {
    left: pupil(eyes.left), right: pupil(eyes.right),
    faceShift: { x: dx * scale * settings.shift, y: dy * scale * settings.shift },
    rotDeg: dx * scale * settings.rotation,
  }
}
export type CatPose = ReturnType<typeof lookAt>

export const playDuration = 1500
export type PetSide = 'left' | 'middle' | 'right' | 'left-ear' | 'right-ear'

// Resolve the click in the moving face's local space. Keyboard activation and
// the separate pet button both give a gentle stroke between the ears.
export function petSide(cat: SVGSVGElement | null, event: Pick<MouseEvent, 'detail' | 'clientX' | 'clientY'>): PetSide {
  const matrix = cat?.querySelector<SVGGElement>('[data-face]')?.getScreenCTM()
  if (!matrix || !event.detail) return 'middle'
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  if (y >= 5 && y < 23) {
    if (x > 8 && x < 24) return 'left-ear'
    if (x > 40 && x < 56) return 'right-ear'
  }
  return x < 27 ? 'left' : x > 37 ? 'right' : 'middle'
}

// Start the flight at the icon even when the touch target is wider.
export function setFishOrigin(cat: SVGSVGElement | null, button: HTMLButtonElement) {
  if (!cat) return
  const matrix = cat.getScreenCTM()
  if (!matrix) return
  const icon = button.querySelector('svg')?.getBoundingClientRect()
  const rect = icon?.width ? icon : button.getBoundingClientRect()
  const center = new DOMPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
  const start = center.matrixTransform(matrix.inverse())
  cat.style.setProperty('--fish-start', start.x + 'px, ' + start.y + 'px')
}

// The overlay is painted above the desk props. Resolve its target inside the
// moving head in the root SVG's coordinates, also when inspecting a single frame.
export function alignContact(overlay: SVGGElement, target: SVGGElement) {
  const root = overlay.ownerSVGElement?.getScreenCTM()
  const anchor = target.getScreenCTM()
  if (!root || !anchor) return
  const point = root.inverse().multiply(anchor)
  if (overlay.hasAttribute('data-hand')) {
    const { a, b, c, d, e, f } = point
    overlay.setAttribute('transform', `matrix(${a} ${b} ${c} ${d} ${e} ${f})`)
  } else {
    overlay.style.setProperty('--bite-x', point.e + 'px')
    overlay.style.setProperty('--bite-y', point.f + 'px')
  }
}
