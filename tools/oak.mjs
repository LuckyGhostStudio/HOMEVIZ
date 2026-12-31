import { writeFileSync, mkdirSync } from 'node:fs'
import { BoxGeometry } from 'three'
import { viewpoints } from '../src/oak/layout.js'
import { ground } from '../src/motion.js'
import { interior } from '../src/oak/index.js'
import { minimalPalette } from '../src/minimal/palette.js'
import { swatch, finishes as oakPalette } from '../src/oak/materials.js'
import { enclosure } from '../src/balcony.js'
import { boxes } from '../src/house.js'

const scheme = process.argv[2] ?? 'oak'
if (!['oak', 'minimal'].includes(scheme)) throw Error('Specify oak or minimal')
const finishes = scheme === 'minimal' ? minimalPalette : oakPalette
mkdirSync('.generated', { recursive: true })
const vertices = [],
  indices = [],
  groups = []
function add(g, rgb, emission) {
  const n = vertices.length / 10
  for (const i of g.index.array) indices.push(i + n)
  const { position, normal } = g.attributes
  const linear = rgb.map((c) => (c / 255) ** 2.2)
  for (let i = 0; i < position.count; i++)
    vertices.push(
      position.getX(i),
      position.getY(i),
      position.getZ(i),
      normal.getX(i),
      normal.getY(i),
      normal.getZ(i),
      ...linear,
      emission,
    )
}
for (const { name, pieces } of interior(scheme)) {
  const items = []
  for (const { material, g, action } of pieces) {
    items.push([
      material,
      vertices.length / 10,
      g.attributes.position.count,
      indices.length,
      g.index.count,
    ])
    add(
      g,
      swatch(material, finishes),
      material === 'splash'
        ? -1
        : /^(chair|coffee|drawer|desk|kitchen|vanity|closet|buffet|washer|fridge|door|shade|sheer|blind|.*Door)/.test(
              action,
            )
          ? -2
          : (finishes[material][2] ?? 0),
    )
  }
  groups.push({ name, items, actions: pieces.map((p) => p.action || null) })
}
const count = vertices.length / 10
for (const {
  mat,
  bounds: [a, b, c, A, B, C],
} of boxes) {
  if (mat === 'glass' || mat === 'frost') continue
  add(
    new BoxGeometry(A - a, B - b, C - c).translate((a + A) / 2, (b + B) / 2, (c + C) / 2),
    [160, 159, 156],
    0,
  )
}
console.log('Interior samples', count, 'triangles including shell', indices.length / 3)
writeFileSync(
  `.generated/${scheme}.json`,
  JSON.stringify({
    groups,
    enclosure: enclosure(),
    finishes,
    views: Object.values(viewpoints).map(({ x, z, yaw, pitch }) => [
      x,
      z,
      yaw,
      pitch,
      ground(x, z, true),
    ]),
  }),
)
writeFileSync(
  `.generated/${scheme}.bin`,
  Buffer.concat(
    [
      new Uint32Array([count, vertices.length / 10, indices.length]),
      new Float32Array(vertices),
      new Uint32Array(indices),
    ].map((v) => Buffer.from(v.buffer)),
  ),
)
