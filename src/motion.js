import { furniture, viewpoints } from './oak/layout.js'
import { boxes, slabs, pipes } from './house.js'
import { rooms, roomAt } from './places.js'
const radius = 0.185
const blockers = boxes.filter((b) => b.solid && b.bounds[1] < 1.95 && b.bounds[4] > 0)
const fitted = [...blockers, ...furniture.map(([x, z, X, Z]) => ({ bounds: [x, 0, z, X, 2, Z] }))]
const overhead = boxes.filter((b) => b.bounds[1] >= 1.95)
const drains = pipes.filter((p) => p.top > 0.3)
const distance = (a, l, r) => Math.max(l - a, 0, a - r)

export function ground(x, z, furnished = false) {
  const tile = slabs.find(({ bounds: [a, , b, A, , B] }) => a <= x && x <= A && b <= z && z <= B)
  if (furnished && tile?.mat === 'wet') return -0.016
  return tile?.bounds[4] ?? 0
}
// Include lintels, soffits and exposed services, even those with no
// horizontal collision. Check the full player radius before entering a bay.
export function ceiling(x, z, furnished = false) {
  let height = Infinity
  if (furnished) {
    const id = roomAt(x, z)?.id
    if (id === 0) height = 2.392
    if (id === 1) height = 2.4
    if (id === 4) height = 2.43
    if (id === 8) height = 2.375
    if (id === 10 || id === 12) height = 2.395
    if (id === 11 && z < 3.14) height = 2.34
  }
  for (const {
    bounds: [a, y, b, A, , B],
  } of overhead) {
    if (y < height && distance(x, a, A) ** 2 + distance(z, b, B) ** 2 < radius ** 2) height = y
  }
  return height
}
export function clear(x, z, furnished = false) {
  if (!roomAt(x, z)) return false
  for (const {
    bounds: [a, , b, A, , B],
  } of furnished ? fitted : blockers) {
    if (distance(x, a, A) ** 2 + distance(z, b, B) ** 2 < radius ** 2) return false
  }
  return !drains.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + radius) ** 2)
}
// Resolve the disc against the closest point on each wall, jamb or pipe.
// A diagonal input keeps its tangent component instead of snagging on a corner.
function slide(pos, dx, dz) {
  const { furnished } = pos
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
  } of furnished ? fitted : blockers) {
    project(Math.max(a, Math.min(A, x)), Math.max(b, Math.min(B, z)), radius)
  }
  for (const p of drains) project(p.x, p.z, radius + p.r)
  if (clear(x, z, furnished)) {
    pos.x = x
    pos.z = z
  } else {
    // Intersecting contacts and the outer footprint still need a safe fallback.
    if (clear(pos.x + dx, pos.z, furnished)) pos.x += dx
    if (clear(pos.x, pos.z + dz, furnished)) pos.z += dz
  }
}

export function move(pos, dx, dz) {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.035)
  for (let i = 0; i < steps; i++) slide(pos, dx / steps, dz / steps)
}
export function spawn(id, furnished = false) {
  const { x, z, yaw, pitch } = (furnished && viewpoints[id]) || rooms[id]
  return {
    x,
    z,
    heading: (yaw * Math.PI) / 180,
    pitch: pitch == null ? -0.076 : (pitch * Math.PI) / 180,
    level: ground(x, z, furnished),
    furnished,
  }
}

// Most switches preserve the exact camera. If a newly enabled object occupies
// the player, find the nearest free point without crossing a wall or threshold.
export function setLayout(pos, furnished) {
  // Preserve jump height while the finished wet-room floor changes underfoot.
  pos.level += ground(pos.x, pos.z, furnished) - ground(pos.x, pos.z, pos.furnished)
  pos.furnished = furnished
  if (!furnished || clear(pos.x, pos.z, true)) return false
  const here = roomAt(pos.x, pos.z)
  for (let step = 1; step <= 50; step++) {
    for (let i = 0; i < 48; i++) {
      const angle = (i * Math.PI) / 24
      const x = pos.x + step * 0.04 * Math.cos(angle),
        z = pos.z + step * 0.04 * Math.sin(angle)
      if (roomAt(x, z) !== here || !clear(x, z, true)) continue
      let accessible = true
      for (let j = 1; j < step; j++)
        if (!clear(pos.x + ((x - pos.x) * j) / step, pos.z + ((z - pos.z) * j) / step)) {
          accessible = false
          break
        }
      if (accessible) {
        Object.assign(pos, { x, z, level: ground(x, z, true) })
        return true
      }
    }
  }
  const { x, z, level } = spawn(here.id, true)
  Object.assign(pos, { x, z, level })
  return true
}
