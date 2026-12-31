import { Box3, Matrix4, Ray, Vector3 } from 'three'
import { boxes } from '../house.js'
import { target, transform } from '../life/motion.js'

// Pick against the leaf in its own frame. A half-open door's world AABB
// includes a large area of empty air. Inflating it compounds that problem.
const cores = boxes
  .filter((b) => b.solid && b.bounds[1] < 2.2 && b.bounds[4] > 0.1)
  .map(({ bounds: b }) => new Box3(new Vector3().fromArray(b), new Vector3().fromArray(b, 3)))
const local = new Ray(),
  inverse = new Matrix4(),
  hit = new Vector3(),
  winner = new Vector3(),
  probe = new Vector3()
export function reachPoint(a, t, side = '', eye) {
  const box = target(a, 0, side)
  const p = box.getCenter(new Vector3())
  if (a.pivot) {
    p.x += (p.x - a.pivot[0]) * 0.68
    p.z += (p.z - a.pivot[1]) * 0.68
    if (a.id.startsWith('door')) p.y = 1.037
  }
  if (a.curtain) {
    p.x = side === 'L' ? box.max.x : box.min.x
    p.y = 1.23
  }
  if (a.blind) p.y = box.min.y
  const m = transform(a, t, side)
  if (eye && !a.pivot && !a.blind && !a.curtain) {
    box.clampPoint(eye.clone().applyMatrix4(inverse.copy(m).invert()), probe)
    p.lerp(probe, 0.55)
  }
  return p.applyMatrix4(m)
}
// Cache only local frames, never hit results. Chairs can shift sideways at
// the same extension, so a changed slide vector invalidates their frame too.
export function syncTarget(c, fraction) {
  if (c.fraction === fraction && c.delta === c.action.delta) return
  c.fraction = fraction
  c.delta = c.action.delta
  c.matrix = fraction ? transform(c.action, fraction, c.side) : null
  c.inverse = c.matrix ? c.matrix.clone().invert() : null
}
export function select(ray, candidates, previous, blocker) {
  let best = null,
    bestScore = Infinity
  const eye = ray.origin
  for (const c of candidates) {
    const { box, matrix } = c
    local.copy(ray)
    if (matrix) local.applyMatrix4(c.inverse ?? inverse.copy(matrix).invert())
    const d = box.distanceToPoint(local.origin)
    if (d > c.range || d < 0.006) continue
    // Allow a small angular error at distance. Prefer an actual hit and
    // retain the previous target through small motions at shared edges.
    const direct = local.intersectBox(box, hit)
    if (!direct) {
      box.getCenter(probe)
      local.closestPointToPoint(probe, hit)
      box.clampPoint(hit, hit)
      local.closestPointToPoint(hit, probe)
      if (probe.distanceTo(hit) > (c.small ? 0.105 : 0.074) + d * 0.05) continue
    }
    if (matrix) hit.applyMatrix4(matrix)
    const distance = hit.distanceTo(eye)
    if (distance > c.range || probe.subVectors(hit, eye).dot(ray.direction) <= 0) continue
    const offset = direct ? 0 : ray.distanceToPoint(hit)
    const score =
      distance * 0.45 +
      offset * 3 +
      (direct ? 0 : 0.13) -
      (c.small ? 0.36 : 0) -
      (previous === c.action.id + (c.side || '') ? 0.08 : 0)
    if (score >= bestScore) continue
    local.origin.copy(eye)
    local.direction.subVectors(hit, eye).normalize()
    if (cores.some((w) => local.intersectBox(w, probe) && eye.distanceTo(probe) < distance - 0.025))
      continue
    if (blocker?.(local, distance, c)) continue
    bestScore = score
    best = c
    winner.copy(hit)
  }
  return best ? { ...best, point: winner.clone(), distance: winner.distanceTo(eye) } : null
}
