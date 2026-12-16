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
