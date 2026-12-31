import { rooms, surveys } from '../src/places.js'
import { ground } from '../src/motion.js'
import { boxes, pipes } from '../src/house.js'
import { width, height, pad, faces } from '../src/atlas.js'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('.generated', { recursive: true })
writeFileSync(
  '.generated/house.json',
  JSON.stringify({
    boxes,
    pipes,
    cameras: rooms.map(({ id, name }) => {
      const [x, z, y, , yaw] = surveys[id]
      return { name, x, z, height: y + ground(x, z), yaw }
    }),
  }),
)
const input = [width, height, pad, boxes.length]
const albedo = {
  glass: -1,
  frost: -1,
  frame: 0.14,
  metal: 0.16,
  utility: 0.25,
  blue: 0.21,
  floor: 0.44,
  wet: 0.29,
  rough: 0.4,
}
for (const [i, { mat, bounds }] of boxes.entries()) {
  input.push(...bounds, albedo[mat] ?? 0.57)
  for (const { x, y, w, h } of faces.slice(i * 6, i * 6 + 6)) input.push(x, y, w, h)
}
writeFileSync('.generated/geometry.txt', input.join(' '))
console.log('Light atlas', width, height)
