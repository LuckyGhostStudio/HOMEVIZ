import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { oak } from '../src/oak/index.js'
import { finishes } from '../src/oak/materials.js'
import { furniture } from '../src/oak/layout.js'
import { rooms, roomAt } from '../src/places.js'
import { clear, move, spawn, setLayout } from '../src/motion.js'

test('all furniture vertices, materials, light samples and faces are valid', () => {
  let count = 0
  for (const { name, pieces } of oak()) {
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
  const file = readFileSync(new URL('../src/assets/oak-light.webp', import.meta.url))
  assert.equal(file.toString('ascii', 12, 16), 'VP8L')
  const size = file.readUInt32LE(21)
  assert.equal((size & 16383) + 1, 1024)
  assert.equal(((size >> 14) & 16383) + 1, Math.ceil(count / 1024))
})

test('furnished spawns and routes are clear from entry to the kitchen, lounge, terrace and hallway', () => {
  for (const { id } of rooms) {
    const { x, z } = spawn(id, true)
    assert.ok(clear(x, z, true), rooms[id].name)
    assert.equal(roomAt(x, z).id, id)
  }
  for (const route of [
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
    const pos = { x: route[0][0], z: route[0][1], furnished: true }
    for (const [x, z] of route.slice(1)) {
      move(pos, x - pos.x, z - pos.z)
      assert.ok(Math.hypot(pos.x - x, pos.z - z) < 0.001, JSON.stringify({ pos, x, z }))
    }
  }
})

test('toggle preserves view and only resolves occupied furniture positions', () => {
  const start = spawn(2, true)
  const pos = { ...start }
  assert.equal(setLayout(pos, false), false)
  assert.equal(setLayout(pos, true), false)
  assert.deepEqual(pos, start)
  for (const [x, z, X, Z] of furniture) {
    const at = { ...start, x: (x + X) / 2, z: (z + Z) / 2 }
    const room = roomAt(at.x, at.z)
    assert.ok(!clear(at.x, at.z, true))
    assert.ok(setLayout(at, true))
    assert.equal(roomAt(at.x, at.z), room)
    assert.ok(clear(at.x, at.z, true))
    assert.equal(at.heading, start.heading)
  }
  const bare = { x: 4.86, z: 5.46 }
  move(bare, 1, 0)
  assert.ok(bare.x > 5.8)
  const oak = { x: 4.86, z: 5.46, furnished: true }
  move(oak, 1, 0)
  assert.ok(oak.x < 5.3)
})
