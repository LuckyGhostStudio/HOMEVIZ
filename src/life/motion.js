import { leafFrame, clearance } from './leaf.js'
import { Box3, Matrix4, Vector3 } from 'three'
import { radius } from '../motion.js'

export function transform(a, t, side = '') {
  const m = new Matrix4()
  if (a.delta) return m.makeTranslation(...a.delta.map((v) => v * t))
  if (a.pivot) {
    const [x, z] = a.pivot
    return m
      .makeTranslation(x, 0, z)
      .multiply(new Matrix4().makeRotationY((a.turn * t * Math.PI) / 2))
      .multiply(new Matrix4().makeTranslation(-x, 0, -z))
  }
  if (a.curtain) {
    const edge = a.point[0] + ((side === 'L' ? -1 : 1) * a.size[0]) / 2
    const folded = a.id === 'shade' ? 0.4 : a.id === 'sheer' ? 0.32 : 0.602
    const scale = 1 + t * ((a.size[0] * 0.51) / folded - 1)
    return m.makeScale(scale, 1, 1).setPosition(edge * (1 - scale), 0, 0)
  }
  if (a.blind) return m.makeScale(1, 1 + 3 * t, 1).setPosition(0, -2.327 * 3 * t, 0)
  return m
}
export function target(a, t = 0, side = '') {
  const size = new Vector3(...a.size),
    center = new Vector3(...a.point)
  if (a.curtain) {
    size.x = a.id === 'shade' ? 0.4 : a.id === 'sheer' ? 0.32 : 0.602
    center.x += (side === 'L' ? -1 : 1) * (a.size[0] - size.x) * 0.5
  }
  return new Box3().setFromCenterAndSize(center, size).applyMatrix4(transform(a, t, side))
}
export function rect(a, t) {
  const { min, max } = target(a, t)
  const result = [min.x, min.z, max.x, max.z]
  if (a.pivot) result.frame = leafFrame(a, t)
  return result
}
export function canSweep(a, start, end, player) {
  // Follow the arc too, since both endpoints can clear the player.
  for (let i = 0; i <= 14; i++) {
    const t = start + ((end - start) * i) / 14
    if (a.pivot) {
      if (clearance(leafFrame(a, t), player.x, player.z) < radius - 1e-6) return false
      continue
    }
    const [x, z, X, Z] = rect(a, t)
    if (
      Math.hypot(Math.max(x - player.x, 0, player.x - X), Math.max(z - player.z, 0, player.z - Z)) <
      radius - 0.000001
    )
      return false
  }
  return true
}
