import test from 'node:test'
import assert from 'node:assert/strict'
import { filmMesh } from '../src/guard.js'
import { boxes, slabs, wraps } from '../src/house.js'
import { clear, move, spawn, ground } from '../src/motion.js'
import { bays, bareOpening, platformZ } from '../src/windows.js'
import { rooms, roomAt, surveys, inspections } from '../src/places.js'
import { width, height } from '../src/atlas.js'
import { readFileSync } from 'node:fs'

test('13 independent viewpoints and matched tripods are inside the intended room', () => {
  assert.equal(rooms.length, 13)
  for (const { id, name } of rooms) {
    for (const [x, z] of [surveys[id], [spawn(id).x, spawn(id).z]]) {
      assert.equal(roomAt(x, z)?.id, id, name)
      assert.ok(clear(x, z), name)
    }
  }
})
test('axis dimensions and lowered floors', () => {
  assert.equal(rooms[3].bounds[2], 9)
  assert.equal(rooms[2].bounds[2] - rooms[2].bounds[0], 7.2)
  assert.equal(ground(4, 5), 0)
  assert.equal(ground(6.4, 2), -0.19)
  assert.equal(ground(14.8, 1), -0.21)
  assert.equal(ground(4, 8), -0.045)
})
test('every traversable sample is supported by a slab', () => {
  for (const {
    bounds: [x, y, z, X, Y, Z],
    mat,
  } of boxes) {
    assert.ok(x < X && y < Y && z < Z, mat)
  }
  for (let i = -5; i <= 325; i++)
    for (let j = -45; j <= 207; j++) {
      const x = i * 0.05,
        z = j * 0.05
      if (clear(x, z))
        assert.ok(
          slabs.some(({ bounds: [a, , b, A, , B] }) => x >= a && x <= A && z >= b && z <= B),
          [x, z].join(','),
        )
    }
})
test('all rooms connected to entry except equipment ledge behind high sill', () => {
  const queue = [[47, 15]]
  const seen = new Set()
  for (let i = 0; i < queue.length; i++) {
    const [a, b] = queue[i]
    for (const [x, z] of [
      [a + 1, b],
      [a - 1, b],
      [a, b + 1],
      [a, b - 1],
    ]) {
      const key = x + ',' + z
      if (seen.has(key) || !clear(x / 10, z / 10)) continue
      queue.push([x, z])
      seen.add(key)
    }
  }
  for (const { x, z, id, name } of rooms)
    assert.equal(seen.has(Math.round(x * 10) + ',' + Math.round(z * 10)), id !== 7, name)
})
test('large movement cannot cross walls, rails or windows', () => {
  const eye = { x: 5, z: 5 }
  move(eye, 0, 100)
  assert.ok(eye.z > 9 && eye.z < 9.45)
  move(eye, 100, 0)
  assert.ok(eye.x > 8 && eye.x < 8.9)
  const bed = spawn(11)
  move(bed, 0, 9)
  assert.ok(bed.z > 7 && bed.z < 7.37)
})
test('lightmap dimensions match mesh atlas', () => {
  const d = readFileSync('src/assets/daylight.webp')
  assert.equal(d.toString('ascii', 12, 16), 'VP8 ')
  assert.equal(d.readUInt16LE(26) & 16383, width)
  assert.equal(d.readUInt16LE(28) & 16383, height)
})

test('balcony has individual pickets, gaps between wraps and no continuous glazing', () => {
  const balcony = boxes.filter(({ bounds }) => bounds[2] > 9.5)
  const bars = balcony.filter(({ mat, bounds: [, y, , , Y] }) => mat === 'rail' && Y - y > 0.9)
  assert.equal(bars.length, 65)
  assert.equal(bars.filter((b) => b.solid).length, 9)
  assert.ok(!balcony.some((b) => b.mat === 'glass'))
  const panels = wraps.filter((w) => w.style === 'panel' && w.z > 9)
  assert.equal(panels.length, 22)
  panels.slice(1).forEach((p, i) => assert.ok(p.left - panels[i].right > 0.1))
  for (const wrap of wraps) {
    const { points, uv, triangles } = filmMesh(wrap)
    assert.equal(points.length / 3, uv.length / 2)
    assert.ok(points.every(Number.isFinite) && uv.every(Number.isFinite))
    assert.ok(triangles.every((i) => Number.isInteger(i) && i >= 0 && i < points.length / 3))
  }
})

test('the 13 paired comparison angles are well formed', () => {
  assert.equal(inspections.length, rooms.length)
  for (const [id, views] of inspections.entries()) {
    assert.equal(views.length, 2)
    assert.notEqual(views[0].label, views[1].label)
    for (const { yaw, pitch } of views) {
      assert.ok(Number.isFinite(yaw) && Math.abs(pitch) < 90, id)
    }
  }
})

test('window profiles follow the photos, and the platform reveal is unglazed on both sides', () => {
  for (const { left, right, north, bath } of bays) {
    const z = north ? -0.8 : 8.2
    const panes = boxes.filter(
      (b) =>
        b.mat === (bath ? 'frost' : 'glass') &&
        b.bounds[0] > left &&
        b.bounds[3] < right &&
        Math.abs(b.bounds[2] - z) < 0.04,
    )
    assert.equal(panes.length, bath ? 2 : 5)
    assert.equal(panes.filter((b) => b.bounds[4] - b.bounds[1] > 1.5).length, bath ? 0 : 1)
  }
  const [a, b, lo, hi] = bareOpening
  const blocked = boxes.filter(
    ({ bounds: [x, y, z, X, Y, Z] }) =>
      x < b && X > a && z < platformZ + 0.15 && Z > platformZ - 0.15 && y < hi && Y > lo,
  )
  assert.deepEqual(blocked, [])
  for (const id of [6, 7]) {
    const pos = spawn(id)
    move(pos, 8.86 - pos.x, 0)
    move(pos, 0, id === 6 ? -3 : 3)
    assert.equal(roomAt(pos.x, pos.z).id, id)
  }
})

test('the passage camera looks through the north bedroom door towards its window', () => {
  const [x, z, h] = surveys[8]
  for (const t of [0.1, 0.13, 0.16, 0.19, 0.22]) {
    const X = x + (12.04 - x) * t,
      Z = z + (-0.8 - z) * t
    assert.ok(
      !boxes.some(
        ({ bounds: [a, y, b, A, Y, B] }) => X >= a && X <= A && Z >= b && Z <= B && h >= y && h <= Y,
      ),
    )
  }
})
