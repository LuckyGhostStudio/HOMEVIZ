// Offline geometry for the 360 viewer. Keep the exact vertex order of the light solver.
import { BoxGeometry, CylinderGeometry } from 'three'
import { writeFileSync } from 'node:fs'
import { boxes, pipes } from '../src/house.js'
import { enclosure } from '../src/balcony.js'
import { interior } from '../src/oak/index.js'
import { minimalPalette } from '../src/minimal/palette.js'
import { finishes, swatch } from '../src/oak/materials.js'
import { viewpoints } from '../src/oak/layout.js'
import { ground } from '../src/motion.js'
const scheme = process.argv[2]
const glazed = process.argv[3] ? process.argv[3] === 'glazed' : scheme === 'minimal'
const palette = scheme === 'oak' ? finishes : minimalPalette
const vertices = [],
  indices = []
function mesh(g, rgb, kind) {
  const offset = vertices.length / 10
  for (const i of g.index.array) indices.push(offset + i)
  const { position: p, normal: n } = g.attributes
  for (let i = 0; i < p.count; i++)
    vertices.push(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), ...rgb, kind)
}
for (const group of interior(scheme))
  for (const { material: m, g } of group.pieces) {
    mesh(g, swatch(m, palette), palette[m][1] || 0)
  }
const count = vertices.length / 10
for (const p of pipes)
  mesh(
    new CylinderGeometry(p.r, p.r, p.top - p.base, 24).translate(p.x, (p.top + p.base) / 2, p.z),
    [185, 181, 174],
    14,
  )
for (const {
  mat,
  bounds: [x, y, z, X, Y, Z],
} of [...boxes, ...(glazed ? enclosure() : [])]) {
  const rgb = /frame|rail|metal|bolt|sash|seal|gasket/.test(mat)
    ? [51, 53, 56]
    : mat === 'glass'
      ? [215, 230, 236]
      : [226, 223, 215]
  mesh(
    new BoxGeometry(X - x, Y - y, Z - z).translate((x + X) / 2, (y + Y) / 2, (z + Z) / 2),
    rgb,
    mat === 'glass' ? 15 : mat === 'frost' ? 23 : 1,
  )
}
writeFileSync(
  '.generated/' + scheme + '.tour',
  Buffer.concat(
    [
      new Uint32Array([count, vertices.length / 10, indices.length]),
      new Float32Array(vertices),
      new Uint32Array(indices),
    ].map((a) => Buffer.from(a.buffer)),
  ),
)
writeFileSync(
  '.generated/' + scheme + '.cams',
  [
    ...Object.values(viewpoints).map(({ x, z }) => [x, ground(x, z, scheme) + 1.55, z]),
    [6.05, 1.14, 5.58],
    [4.75, 1.57, 5.42],
  ]
    .map((a) => a.join(' '))
    .join('\n'),
)
