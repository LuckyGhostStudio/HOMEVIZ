import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { interior } from '../src/oak/index.js'
import { minimalPalette } from '../src/minimal/palette.js'
import { finishes as oakPalette } from '../src/oak/materials.js'
import { footprints, viewpoints } from '../src/oak/layout.js'
import { rooms, roomAt } from '../src/places.js'
import { clear, move, spawn, setLayout, ground, ceiling } from '../src/motion.js'

for (const [scheme, finishes] of Object.entries({ oak: oakPalette, minimal: minimalPalette })) {
  const furniture = footprints[scheme]
  test(
    scheme + ' / ' + 'all furniture vertices, materials, light samples and faces are valid',
    () => {
      let count = 0
      for (const { name, pieces } of interior(scheme)) {
        for (const { material, g } of pieces) {
          assert.ok(finishes[material], name + ' ' + material)
          const { position, normal } = g.attributes
          assert.ok(position.array.every(Number.isFinite), name + ' positions')
          assert.ok(normal.array.every(Number.isFinite), name + ' normals')
          assert.ok(
            g.index.array.every((i) => i < position.count),
            name + ' faces',
          )
          count += position.count
        }
      }
      const file = readFileSync(new URL(`../src/assets/${scheme}-light.webp`, import.meta.url))
      assert.equal(file.toString('ascii', 12, 16), 'VP8L')
      const size = file.readUInt32LE(21)
      assert.equal((size & 16383) + 1, 1024)
      assert.equal(((size >> 14) & 16383) + 1, Math.ceil(count / 1024))
    },
  )

  test(
    scheme + ' / ' + 'furnished viewpoints and routes from the landing to all rooms are clear',
    () => {
      for (const { id } of rooms) {
        assert.ok(viewpoints[id], rooms[id].name)
        const { x, z } = spawn(id, scheme)
        assert.ok(clear(x, z, scheme), rooms[id].name)
        assert.equal(roomAt(x, z).id, id)
      }
      // The equipment ledge is behind a sill. It has a teleport only.
      const corridor = [
        [4.72, 3.84],
        [9.71, 3.68],
      ]
      const suite = [...corridor, [12.91, 3.68], [14.58, 3.68]]
      for (const route of [
        [
          [2.264, -1.176],
          [4.72, -1.176],
          [4.72, 1.93],
        ],
        [...corridor, [9.71, 2.22], [9.16, 2.22], [9.16, 0.91]],
        [...corridor, [11.045, 3.68], [11.045, 0.61]],
        [...corridor, [9.71, 4.641], [10.379, 4.641], [10.379, 6.934]],
        [...suite, [14.58, 1.22], [14.106, 1.22], [14.106, 0.588]],
        [...suite, [14.58, 1.182], [15.029, 1.182]],
        [...suite, [13.144, 3.86], [13.144, 6.91], [14.739, 6.91]],
        [
          [4.72, 3.84],
          [6.69, 3.84],
          [6.69, 2.561],
          [6.258, 2.561],
        ],
        [
          [6.69, 2.561],
          [6.449, 2.305],
          [6.449, 1.242],
          [6, 1.242],
        ],
        [
          [4.72, 1.93],
          [4.72, 3.84],
          [2.19, 3.84],
          [2.19, 5.26],
          [1.2, 5.26],
          [1.2, 6.96],
        ],
        [
          [4.72, 3.84],
          [4.88, 5.66],
          [4.88, 8.47],
          [1.22, 8.47],
        ],
        [
          [4.88, 8.47],
          [6.38, 8.47],
          [6.38, 9.18],
        ],
        [
          [4.72, 3.84],
          [7.86, 3.84],
          [7.86, 6.34],
        ],
        [
          [4.72, 3.84],
          [9.6, 3.7],
          [11.02, 3.68],
        ],
      ]) {
        const pos = { x: route[0][0], z: route[0][1], scheme }
        assert.ok(clear(pos.x, pos.z, scheme), JSON.stringify(pos))
        for (const [x, z] of route.slice(1)) {
          move(pos, x - pos.x, z - pos.z)
          assert.ok(Math.hypot(pos.x - x, pos.z - z) < 0.001, JSON.stringify({ pos, x, z }))
        }
      }
    },
  )

  test(
    scheme + ' / ' + 'toggle preserves view and only resolves occupied furniture positions',
    () => {
      const start = spawn(2, scheme)
      const pos = { ...start }
      assert.equal(setLayout(pos, null), false)
      assert.equal(setLayout(pos, scheme), false)
      assert.deepEqual(pos, start)
      for (const [x, z, X, Z] of furniture) {
        const at = { ...start, x: (x + X) / 2, z: (z + Z) / 2 }
        const room = roomAt(at.x, at.z)
        assert.ok(!clear(at.x, at.z, scheme))
        assert.ok(setLayout(at, scheme))
        assert.equal(roomAt(at.x, at.z), room)
        assert.ok(clear(at.x, at.z, scheme))
        assert.equal(at.heading, start.heading)
      }
      const bare = { x: 4.86, z: 5.46 }
      move(bare, 1, 0)
      assert.ok(bare.x > 5.8)
      const oak = { x: 4.86, z: 5.46, scheme }
      move(oak, 1, 0)
      assert.ok(oak.x < 5.3)
    },
  )

  test(
    scheme + ' / ' + 'finished bath floors preserve jump height and return to surveyed levels',
    () => {
      for (const [id, level] of [
        [10, -0.19],
        [12, -0.21],
      ]) {
        const pos = spawn(id, scheme)
        assert.equal(pos.level, -0.016)
        assert.equal(ground(pos.x, pos.z), level)
        assert.equal(ceiling(pos.x, pos.z, scheme), 2.395)
        pos.level += 0.23
        assert.equal(setLayout(pos, null), false)
        assert.ok(Math.abs(pos.level - level - 0.23) < 1e-6)
        assert.equal(setLayout(pos, scheme), false)
        assert.ok(Math.abs(pos.level - 0.214) < 1e-6)
      }
    },
  )

  test(
    scheme +
      ' / ' +
      'the fitted plan places glass and mirrors in the intended rooms and keeps the platform separate',
    () => {
      const pieces = interior(scheme).flatMap((group) => group.pieces)
      const inRooms = (finish) =>
        pieces
          .filter(({ material }) => material === finish)
          .map(({ g }) => {
            const p = g.attributes.position
            return roomAt(p.getX(0), p.getZ(0)).id
          })
      assert.deepEqual(inRooms('splash'), [6, 10, 12])
      assert.deepEqual(inRooms('mirror'), [1, 10, 12])
      for (const mode of [null, scheme]) {
        const p = { x: 9.14, z: 1.175, scheme: mode }
        move(p, 0, -1.2)
        assert.equal(roomAt(p.x, p.z).id, 6)
      }
    },
  )
}
test('larger guest clearance, balcony furniture and switching between furnished plans', () => {
  const pos = { ...spawn(5, 'minimal'), x: 11.94, z: 1.996 }
  assert.ok(clear(pos.x, pos.z, 'minimal'))
  assert.ok(!clear(pos.x, pos.z, 'oak'))
  assert.ok(setLayout(pos, 'oak'))
  assert.equal(roomAt(pos.x, pos.z).id, 5)
  assert.ok(clear(pos.x, pos.z, 'oak'))
  const bench = { ...spawn(3, 'oak'), x: 8.17, z: 9.2 }
  assert.ok(clear(bench.x, bench.z, 'oak'))
  assert.ok(setLayout(bench, 'minimal'))
  assert.equal(roomAt(bench.x, bench.z).id, 3)
  assert.ok(clear(bench.x, bench.z, 'minimal'))
  for (const { id } of rooms) {
    const eye = spawn(id, 'oak')
    const snapshot = { ...eye }
    assert.equal(setLayout(eye, 'minimal'), false)
    assert.equal(setLayout(eye, 'oak'), false)
    assert.deepEqual(eye, snapshot)
  }
})
