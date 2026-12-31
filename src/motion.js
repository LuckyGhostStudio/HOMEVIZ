import { clearance, nearest } from './life/leaf.js'
import { footprints, fixedFootprints, viewpoints } from './oak/layout.js'
import { boxes, slabs, pipes } from './house.js'
import { rooms, roomAt } from './places.js'
export const radius = 0.185
const blockers = boxes.filter((b) => b.solid && b.bounds[1] < 1.95 && b.bounds[4] > 0)
const fitted = Object.fromEntries(
  Object.entries(footprints).map(([scheme, items]) => [
    scheme,
    [...blockers, ...items.map(([x, z, X, Z]) => ({ bounds: [x, 0, z, X, 2, Z] }))],
  ]),
)
const overhead = boxes.filter((b) => b.bounds[1] >= 1.95)
// Moving leaves and seats replace their design footprint, never the shell.
const layouts = { ...fitted }
const dynamic = {}
export function liveLayout(scheme, rects) {
  if (!scheme) return
  const base = fixedFootprints[scheme]
  dynamic[scheme] = rects ? [...base, ...rects] : null
  layouts[scheme] = rects
    ? [
        ...blockers,
        ...dynamic[scheme].map((r) => ({ bounds: [r[0], 0, r[1], r[2], 2, r[3]], frame: r.frame })),
      ]
    : fitted[scheme]
}
export const obstacles = (scheme) => dynamic[scheme] || footprints[scheme]
const drains = pipes.filter((p) => p.top > 0.3)
const distance = (a, l, r) => Math.max(l - a, 0, a - r)

export function ground(x, z, scheme = null) {
  const tile = slabs.find(({ bounds: [a, , b, A, , B] }) => a <= x && x <= A && b <= z && z <= B)
  if (scheme && tile?.mat === 'wet') return -0.016
  return tile?.bounds[4] ?? 0
}
// Include lintels, soffits and exposed services, even those with no
// horizontal collision. Check the full player radius before entering a bay.
export function ceiling(x, z, scheme = null) {
  let height = Infinity
  if (scheme) {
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
export function clear(x, z, scheme = null) {
  if (!roomAt(x, z)) return false
  for (const {
    bounds: [a, , b, A, , B],
    frame,
  } of layouts[scheme] ?? blockers) {
    if (
      frame
        ? clearance(frame, x, z) < radius
        : distance(x, a, A) ** 2 + distance(z, b, B) ** 2 < radius ** 2
    )
      return false
  }
  return !drains.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + radius) ** 2)
}
// Resolve the disc against the closest point on each wall, jamb or pipe.
// A diagonal input keeps its tangent component instead of snagging on a corner.
function slide(pos, dx, dz) {
  const { scheme } = pos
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
    frame,
  } of layouts[scheme] ?? blockers) {
    if (frame) project(...nearest(frame, x, z), radius)
    else project(Math.max(a, Math.min(A, x)), Math.max(b, Math.min(B, z)), radius)
  }
  for (const p of drains) project(p.x, p.z, radius + p.r)
  if (clear(x, z, scheme)) {
    pos.x = x
    pos.z = z
  } else {
    // Intersecting contacts and the outer footprint still need a safe fallback.
    if (clear(pos.x + dx, pos.z, scheme)) pos.x += dx
    if (clear(pos.x, pos.z + dz, scheme)) pos.z += dz
  }
}

export function move(pos, dx, dz) {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.035)
  for (let i = 0; i < steps; i++) slide(pos, dx / steps, dz / steps)
}
export function spawn(id, scheme = null) {
  const { x, z, yaw, pitch } = (scheme && viewpoints[id]) || rooms[id]
  return {
    x,
    z,
    heading: (yaw * Math.PI) / 180,
    pitch: pitch == null ? -0.076 : (pitch * Math.PI) / 180,
    level: ground(x, z, scheme),
    scheme,
  }
}

// Most switches preserve the exact camera. If a newly enabled object occupies
// the player, find the nearest free point without crossing a wall or threshold.
export function setLayout(pos, scheme) {
  // Preserve jump height while the finished wet-room floor changes underfoot.
  pos.level += ground(pos.x, pos.z, scheme) - ground(pos.x, pos.z, pos.scheme)
  pos.scheme = scheme
  if (!scheme || clear(pos.x, pos.z, scheme)) return false
  const here = roomAt(pos.x, pos.z)
  for (let step = 1; step <= 50; step++) {
    for (let i = 0; i < 48; i++) {
      const angle = (i * Math.PI) / 24
      const x = pos.x + step * 0.04 * Math.cos(angle),
        z = pos.z + step * 0.04 * Math.sin(angle)
      if (roomAt(x, z) !== here || !clear(x, z, scheme)) continue
      let accessible = true
      for (let j = 1; j < step; j++)
        if (!clear(pos.x + ((x - pos.x) * j) / step, pos.z + ((z - pos.z) * j) / step)) {
          accessible = false
          break
        }
      if (accessible) {
        Object.assign(pos, { x, z, level: ground(x, z, scheme) })
        return true
      }
    }
  }
  const { x, z, level } = spawn(here.id, scheme)
  Object.assign(pos, { x, z, level })
  return true
}
