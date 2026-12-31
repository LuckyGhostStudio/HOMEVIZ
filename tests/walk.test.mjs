import test from 'node:test'
import assert from 'node:assert/strict'
import { createResolutionController } from '../src/resolution.js'
import { createWalker } from '../src/walk.js'
import { ceiling, clear, ground, move } from '../src/motion.js'

const defaults = { speed: 2.05, eye: 1.6, effects: true }
const idle = { forward: 0, right: 0 }
const ahead = { ...idle, forward: 1 }
const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b)
function run(fps, input) {
  const pos = { x: 5, z: 5, level: 0, heading: Math.PI / 2 }
  const walk = createWalker()
  const tick = (keys) => walk.advance(pos, keys, defaults, 1 / fps)
  for (let i = 0; i < fps / 2; i++) tick(input)
  const distance = Math.hypot(pos.x - 5, pos.z - 5)
  const x = pos.x,
    z = pos.z
  for (let i = 0; i < fps; i++) tick(idle)
  assert.equal(tick(idle), false)
  assert.equal(walk.eyeOffset, 0)
  assert.equal(walk.zoom, 1)
  return { distance, drift: Math.hypot(pos.x - x, pos.z - z) }
}

test('90 ms start, 40 ms stop and identical diagonal speed at 30–144 Hz', () => {
  for (const fps of [30, 60, 90, 120, 144]) {
    const { distance, drift } = run(fps, ahead)
    near(distance, defaults.speed * (0.5 - 0.09 / 2))
    near(drift, (defaults.speed * 0.04) / 2)
    near(run(fps, { ...ahead, right: 1 }).distance, distance)
    near(run(fps, { ...ahead, fast: true }).distance, distance * 1.75)
  }
})
test('turn immediately, reverse direction quickly and cancel held controls', () => {
  const pos = { x: 5, z: 5, level: 0, heading: 0 }
  const walk = createWalker()
  walk.advance(pos, ahead, defaults, 0.1)
  const z = pos.z
  pos.heading = Math.PI / 2
  walk.advance(pos, ahead, defaults, 1 / 60)
  near(pos.z, z)
  near(pos.x, 5 + defaults.speed / 60)
  const stop = pos.x
  for (let i = 0; i < 6; i++) walk.advance(pos, { ...idle, forward: -1 }, defaults, 1 / 60)
  assert.ok(pos.x < stop)
  walk.reset()
  assert.equal(walk.advance(pos, idle, defaults, 1 / 60), false)
})
test('a glancing approach clears both jambs without cutting through the wall', () => {
  for (const x of [9.41, 10.26, 9.1]) {
    const pos = { x, z: 3.62 }
    for (let i = 0; i < 80; i++) {
      move(pos, 0, -0.02)
      assert.ok(clear(pos.x, pos.z))
    }
    if (x === 9.1) assert.ok(pos.z > 3.26)
    else assert.ok(pos.z < 2.5)
  }
})
test('no bounce against a wall, restrained sprint, crouch and focus reset', () => {
  const pos = { x: 8, z: 3.2650001, level: 0, heading: 0 }
  const walk = createWalker()
  for (let i = 0; i < 40; i++) walk.advance(pos, { ...ahead, fast: true }, defaults, 1 / 60)
  near(walk.eyeOffset, 0)
  near(walk.zoom, 1)
  for (let i = 0; i < 40; i++)
    walk.advance(pos, { ...idle, crouch: true, focus: true }, defaults, 1 / 60)
  near(walk.eyeOffset, -0.53)
  near(walk.zoom, 1.65)
  walk.reset()
  near(walk.eyeOffset, 0)
  near(walk.zoom, 1)
  pos.heading = Math.PI
  for (let i = 0; i < 16; i++) {
    walk.advance(pos, { ...ahead, fast: true }, { ...defaults, effects: false }, 1 / 60)
    assert.equal(walk.eyeOffset, 0)
    assert.equal(walk.zoom, 1)
  }
})

test('only sustained missed frames reduce rendering scale, idle restores detail', () => {
  const scale = createResolutionController()
  for (let i = 0; i < 120; i++) assert.equal(scale(i * 16, true), 1)
  for (let i = 0; i < 32; i++) scale(2000 + i * 35, true)
  near(scale(3120, true), 0.6)
  near(scale(3140, false), 0.6)
  near(scale(3500, false), 0.6)
  near(scale(4200, false), 1)
  // A single redraw or one small mouse nudge doesn't lose sharpness.
  near(scale(4300, true), 1)
  near(scale(4320, false), 1)
  for (let i = 0; i < 250; i++) scale(4600 + i * 16, true)
  near(scale(8600, true), 1)
})

test('jump trajectory and landing are consistent at 30–144 Hz, including mid-air presses', () => {
  for (const fps of [30, 60, 90, 144]) {
    const walk = createWalker()
    const pos = { x: 5, z: 5, level: 0, heading: 0 }
    let peak = 0,
      frames = 0
    do {
      walk.advance(
        pos,
        { ...idle, jump: frames === 0 || frames === Math.round(fps / 4) },
        defaults,
        1 / fps,
      )
      peak = Math.max(peak, pos.level)
      assert.ok(++frames <= fps)
    } while (walk.airborne)
    near(peak, 0.3721, 0.002)
    near(frames / fps, 0.488, 1 / fps)
    near(pos.level, 0)
    for (let i = 0; i < fps; i++) walk.advance(pos, idle, defaults, 1 / fps)
    assert.equal(walk.eyeOffset, 0)
    walk.advance(pos, { ...idle, jump: true }, defaults, 1 / fps)
    assert.ok(walk.airborne)
    walk.reset()
    assert.ok(!walk.airborne)
  }
})

test('sprint jump crosses a lowered threshold and stops at the balcony curb', () => {
  for (const z of [6.97, 9.1]) {
    const pos = { x: 5, z, level: ground(5, z), heading: Math.PI }
    const walk = createWalker()
    for (let i = 0; i < 36; i++) {
      walk.advance(
        pos,
        { ...ahead, fast: true, jump: i === 0 },
        { ...defaults, effects: false },
        1 / 60,
      )
      assert.ok(clear(pos.x, pos.z))
      assert.ok(pos.z < 9.35)
      assert.equal(walk.eyeOffset, 0)
      if (i === 14) assert.ok(walk.airborne && pos.level > 0.31)
    }
    assert.ok(pos.z > 7.4)
    assert.ok(!walk.airborne)
    near(pos.level, -0.045)
  }
})

test('tall viewpoint stays below lintels during takeoff and on approach', () => {
  const options = { ...defaults, eye: 1.95 }
  assert.equal(ceiling(5, 7.4), 2.28)
  for (const z of [7.38, 6.7]) {
    const pos = { x: 5, z, level: 0, heading: Math.PI }
    const walk = createWalker()
    let peak = 0
    for (let i = 0; i < 45; i++) {
      walk.advance(pos, { ...idle, forward: z < 7 ? 1 : 0, jump: i === 0 }, options, 1 / 60)
      assert.ok(pos.level + options.eye + walk.eyeOffset < ceiling(pos.x, pos.z) - 0.1)
      peak = Math.max(peak, pos.level)
    }
    assert.ok(peak > 0.2 && peak <= 0.373)
    assert.ok(!walk.airborne)
    near(pos.level, ground(pos.x, pos.z))
  }
})
