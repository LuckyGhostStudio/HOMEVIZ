import { boxes, slabs, pipes } from './house.js'
import { rooms, roomAt } from './places.js'
const radius = 0.185
const blockers = boxes.filter((b) => b.solid && b.bounds[1] < 1.95 && b.bounds[4] > 0)
const drains = pipes.filter((p) => p.top > 0.3)
const distance = (a, l, r) => Math.max(l - a, 0, a - r)

export function ground(x, z) {
  const tile = slabs.find(({ bounds: [a, , b, A, , B] }) => a <= x && x <= A && b <= z && z <= B)
  return tile?.bounds[4] ?? 0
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
export function move(pos, dx, dz) {
  // Split long frames and resolve axes separately to slide along walls.
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.065)
  for (let i = 0; i < steps; i++) {
    if (clear(pos.x + dx / steps, pos.z)) pos.x += dx / steps
    if (clear(pos.x, pos.z + dz / steps)) pos.z += dz / steps
  }
}
export function spawn(id) {
  const { x, z, yaw } = rooms[id]
  return { x, z, heading: (yaw * Math.PI) / 180, pitch: -0.076, level: ground(x, z) }
}
