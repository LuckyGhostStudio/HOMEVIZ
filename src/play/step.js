import { clear } from '../motion.js'
import { canSweep } from '../life/motion.js'
import { roomAt } from '../places.js'
// Try short, straight, unobstructed steps, preferring a retreat over
// sideways travel. Never cross a room boundary or move through a cabinet.
export function findSpace(pos, a, from, to) {
  if (canSweep(a, from, to, pos)) return
  const here = roomAt(pos.x, pos.z)
  const away = Math.atan2(pos.z - a.point[2], pos.x - a.point[0])
  for (let r = 0.07; r < 0.68; r += 0.05) {
    for (let n = 0; n < 24; n++) {
      const angle = away + ((n % 2 ? -1 : 1) * Math.ceil(n / 2) * Math.PI) / 12
      const dx = r * Math.cos(angle),
        dz = r * Math.sin(angle)
      const end = { x: pos.x + dx, z: pos.z + dz }
      if (
        roomAt(end.x, end.z) !== here ||
        !clear(end.x, end.z, pos.scheme) ||
        !canSweep(a, from, to, end)
      )
        continue
      const steps = Math.ceil(r / 0.03)
      let ok = true
      for (let i = 1; i < steps; i++)
        if (!clear(pos.x + (dx * i) / steps, pos.z + (dz * i) / steps, pos.scheme)) {
          ok = false
          break
        }
      if (ok) return { x: pos.x, z: pos.z, dx, dz, duration: 0.17 + r * 0.58 }
    }
  }
}
