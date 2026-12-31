import { rooms, surveys, inspections } from '../src/places.js'
import { filmMesh } from '../src/guard.js'
import { ground } from '../src/motion.js'
import { boxes, pipes, wraps } from '../src/house.js'
import { width, height, pad, faces } from '../src/atlas.js'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('.generated', { recursive: true })
writeFileSync(
  '.generated/house.json',
  JSON.stringify({
    boxes,
    pipes,
    wraps: wraps.map((w) => ({ style: w.style, seed: w.seed, ...filmMesh(w) })),
    cameras: rooms.flatMap(({ id, name }) => {
      const [x, z, y] = surveys[id]
      return inspections[id].map(({ label, yaw, pitch }) => ({
        id,
        name: name + ' / ' + label,
        x,
        z,
        height: y + ground(x, z),
        yaw,
        pitch,
      }))
    }),
  }),
)
const input = [width, height, pad, boxes.length + wraps.length]
const albedo = {
  glass: -1,
  frost: -1,
  frame: 0.14,
  metal: 0.16,
  utility: 0.25,
  rail: 0.12,
  bolt: 0.22,
  gasket: 0.05,
  trim: 0.65,
  valve: 0.18,
  floor: 0.44,
  wet: 0.29,
  rough: 0.4,
}
for (const [i, { mat, bounds }] of boxes.entries()) {
  input.push(...bounds, albedo[mat] ?? 0.57)
  for (const { x, y, w, h } of faces.slice(i * 6, i * 6 + 6)) input.push(x, y, w, h)
}
// Thin shadow proxies only for the axis-aligned daylight solver.
for (const { left, right, z, side, bottom, top, depth } of wraps) {
  const bounds = side
    ? [z - depth, bottom, left, z + depth, top, right]
    : [left, bottom, z - depth, right, top, z + depth]
  input.push(...bounds, 0.21, ...Array(24).fill(0))
}
writeFileSync('.generated/geometry.txt', input.join(' '))
console.log('Light atlas', width, height)
