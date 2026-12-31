import assert from 'node:assert/strict'
import test from 'node:test'
import { createMouseTurn } from '../src/mouse.js'
import { coffee, sideTable } from '../src/minimal/tables.js'
import { boxes } from '../src/house.js'
import { enclosure, isBalconyRail, railLine } from '../src/balcony.js'
import { clear, move } from '../src/motion.js'
import { interior } from '../src/oak/index.js'
import { plan } from '../src/map.js'

test('mouse smoothing preserves motion and stops within 50 ms plus one frame', () => {
  for (const rate of [30, 60, 90, 120, 144, 240]) {
    const mouse = createMouseTurn()
    let yaw = 0,
      pitch = 0
    const tick = () =>
      mouse.advance(1 / rate, (x, y) => {
        yaw += x
        pitch += y
      })
    mouse.add(0.025, -0.004)
    mouse.add(0.075, 0.002)
    tick()
    assert.ok(yaw > 0 && yaw < 0.1)
    for (let i = 0; i < Math.ceil(0.05 * rate); i++) tick()
    assert.ok(Math.abs(yaw - 0.1) < 1e-10 && Math.abs(pitch + 0.002) < 1e-10)
    const stopped = yaw
    tick()
    assert.equal(yaw, stopped)
    mouse.add(1, 1)
    mouse.reset()
    tick()
    assert.equal(yaw, stopped)
  }
})
test('mouse filter attenuates uneven frame delivery without changing final angle', () => {
  const mouse = createMouseTurn()
  const turns = []
  for (let i = 0; i < 60; i++) {
    mouse.add(i % 2 ? 0.003 : 0.017, 0)
    mouse.advance(1 / 60, (x) => turns.push(x))
  }
  assert.ok(Math.max(...turns) - Math.min(...turns) < 0.008)
  mouse.advance(0.1, (x) => turns.push(x))
  assert.ok(Math.abs(turns.reduce((a, b) => a + b) - 0.6) < 1e-10)
})
test('larger living room table, side table and both passing lanes are aligned', () => {
  const group = interior('minimal').find(({ name }) => name.includes('石材茶几'))
  const { g } = group.pieces.find(({ material }) => material === 'travertine')
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  assert.ok(Math.abs(max.z - min.z - 1.36) < 0.001)
  assert.ok(Math.abs(max.x - min.x - 0.76) < 0.001)
  assert.ok(min.x - 6.401 > 0.41 && 8.401 - max.x > 0.82)
  assert.ok(sideTable.z - sideTable.radius - max.z > 0.08)
  assert.ok(!clear(coffee.x, 4.8, 'minimal'))
  for (const x of [6.61, 7.9]) {
    const pos = { x, z: 4.1, scheme: 'minimal' }
    move(pos, 0, 2.4)
    assert.ok(Math.abs(pos.z - 6.5) < 0.001 && Math.abs(pos.x - x) < 0.001)
  }
})
test('glazing stays within the opening and the original curb still blocks the edge', () => {
  const panes = enclosure().filter((p) => p.mat === 'glass')
  assert.equal(panes.length, 7)
  for (const {
    bounds: [x, y, z, X, Y, Z],
  } of enclosure()) {
    assert.ok(x >= 0.1 && X <= 8.9 && y >= 0.095 && Y <= 2.315)
    assert.ok(x < X && y < Y && z < Z && z > 9.53 && Z < 9.725)
  }
  const guard = boxes.filter(isBalconyRail)
  assert.ok(guard.length > 70)
  assert.ok(guard.every(({ bounds: b }) => b[2] >= railLine - 0.05 && b[5] < railLine + 0.05))
  for (const scheme of ['minimal', 'oak', null]) {
    const pos = { x: 4.6, z: 8.9, scheme }
    move(pos, 0, 1.8)
    assert.ok(pos.z < 9.35 && pos.z > 9.3)
  }
  assert.equal(plan(3, true, null, 'clear'), plan(3, true, null, 'open'))
  assert.notEqual(plan(3, true, 'minimal', 'clear'), plan(3, true, 'minimal', 'glazed'))
})
