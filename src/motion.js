import { boxes, slabs, pipes } from './house.js'
import { rooms, roomAt } from './places.js'
const radius = 0.185
const blockers = boxes.filter((b) => b.solid && b.bounds[1] < 1.95 && b.bounds[4] > 0)
const overhead = boxes.filter((b) => b.bounds[1] >= 1.95)
const drains = pipes.filter((p) => p.top > 0.3)
const distance = (a, l, r) => Math.max(l - a, 0, a - r)

export function ground(x, z) {
  const tile = slabs.find(({ bounds: [a, , b, A, , B] }) => a <= x && x <= A && b <= z && z <= B)
  return tile?.bounds[4] ?? 0
}
// Include lintels, soffits and exposed services, even those with no
// horizontal collision. Check the full player radius before entering a bay.
export function ceiling(x, z) {
  let height = Infinity
  for (const {
    bounds: [a, y, b, A, , B],
  } of overhead) {
    if (y < height && distance(x, a, A) ** 2 + distance(z, b, B) ** 2 < radius ** 2) height = y
  }
  return height
}
export function clear(x, z) {
  if (!roomAt(x, z)) return false
  for (const {
    bounds: [a, , b, A, , B],
  } of blockers) {
    if (distance(x, a, A) ** 2 + distance(z, b, B) ** 2 < radius ** 2) return false
  }
  return !drains.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + radius) ** 2)
}
// Resolve the disc against the closest point on each wall, jamb or pipe.
// A diagonal input keeps its tangent component instead of snagging on a corner.
function slide(pos, dx, dz) {
  let x = pos.x + dx,
    z = pos.z + dz
  function project(a, b, r) {
    const u = x - a,
      v = z - b
    const d2 = u * u + v * v
    if (d2 >= r * r || !d2) return
    const scale = (r + 1e-7) / Math.sqrt(d2)
    x = a + u * scale
    z = b + v * scale
  }
  for (const {
    bounds: [a, , b, A, , B],
  } of blockers) {
    project(Math.max(a, Math.min(A, x)), Math.max(b, Math.min(B, z)), radius)
  }
  for (const p of drains) project(p.x, p.z, radius + p.r)
  if (clear(x, z)) {
    pos.x = x
    pos.z = z
  } else {
    // Intersecting contacts and the outer footprint still need a safe fallback.
    if (clear(pos.x + dx, pos.z)) pos.x += dx
    if (clear(pos.x, pos.z + dz)) pos.z += dz
  }
}

export function move(pos, dx, dz) {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.035)
  for (let i = 0; i < steps; i++) slide(pos, dx / steps, dz / steps)
}
export function spawn(id) {
  const { x, z, yaw } = rooms[id]
  return { x, z, heading: (yaw * Math.PI) / 180, pitch: -0.076, level: ground(x, z) }
}
