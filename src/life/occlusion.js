import { boxes } from '../house.js'

// At eye level, use only floor-to-ceiling opaque cores. With both ends of
// every tangent covered by the same slab, the entire convex box is hidden.
// Do not classify through a window, opening or past the top of a partition.
const walls = boxes
  .filter(({ mat, bounds: b }) => ['cast', 'wall'].includes(mat) && b[1] <= 0 && b[4] >= 2.72)
  .map(({ bounds: [x, , z, X, , Z] }) =>
    X - x > Z - z
      ? [false, (z + Z) / 2, x + 0.002, X - 0.002]
      : [true, (x + X) / 2, z + 0.002, Z - 0.002],
  )
export function hidden(eye, box, mirrorX) {
  if (box.max.y > 2.76 || box.min.y < -0.2) return false
  const { min, max } = box
  for (let i = 0; i < walls.length; i++) {
    const [cross, plane, a, b] = walls[i]
    // A reflected eye is behind the wall that supports the glass. Only
    // count occluders entirely in front of that mirror.
    if (mirrorX !== undefined && (!cross || (plane - mirrorX) * (eye.x - mirrorX) >= 0)) continue
    const origin = cross ? eye.x : eye.z,
      left = cross ? min.x : min.z,
      right = cross ? max.x : max.z
    if (origin < plane ? left <= plane : right >= plane) continue
    const v = cross ? eye.z : eye.x
    const lo = (cross ? min.z : min.x) - v,
      hi = (cross ? max.z : max.x) - v
    const first = (plane - origin) / (left - origin),
      last = (plane - origin) / (right - origin)
    if (v + Math.min(lo * first, lo * last) > a && v + Math.max(hi * first, hi * last) < b)
      return true
  }
  return false
}
