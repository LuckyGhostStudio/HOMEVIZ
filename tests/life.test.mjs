import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { readFileSync } from 'node:fs'
import { home, periods } from '../src/life/engine.js'
import { catalog } from '../src/life/catalog.js'
import { target } from '../src/life/motion.js'
import { stops, hasHD, hasBalcony } from '../src/life/tour.js'
import { clear, spawn, move } from '../src/motion.js'
import { rooms } from '../src/places.js'
import { interior } from '../src/oak/index.js'
import { enclosure } from '../src/balcony.js'
import { farIndex } from '../src/life/lod.js'
import { fixedFootprints, footprints } from '../src/oak/layout.js'
test('far detail retains valid vertex ranges across shapes and copies box edges exactly', () => {
  const parts = [
    new T.CylinderGeometry(1, 1, 2, 17),
    new T.SphereGeometry(1, 31, 13),
    new T.BoxGeometry(),
  ]
  const far = farIndex(parts)
  assert.ok(far.count < parts.reduce((n, g) => n + g.index.count, 0))
  const size = parts.reduce((n, g) => n + g.attributes.position.count, 0)
  assert.ok(far.array.every((i) => i < size))
  const box = parts.at(-1)
  assert.deepEqual(
    [...far.array.slice(-box.index.count)],
    Array.from(box.index.array, (i) => i + size - box.attributes.position.count),
  )
})
test('live layouts replace only leaves, dining chairs and coffee tables', () => {
  for (const scheme of ['oak', 'minimal']) {
    assert.equal(
      footprints[scheme].length - fixedFootprints[scheme].length,
      7 + 4 + (scheme === 'oak' ? 2 : 1),
    )
  }
})
function simulation(scheme) {
  const pos = spawn(2, scheme)
  const uniforms = {
    circuits: { value: rooms.map(() => new T.Vector2()) },
    seats: { value: new T.Vector4() },
    chairDrift: { value: new T.Vector4() },
    accent: { value: new T.Vector4() },
  }
  for (const name of ['daylight', 'sunset', 'computer', 'hob', 'tableMove', 'warmth'])
    uniforms[name] = { value: 0 }
  const scene = new T.Scene()
  const view = { scene, targets: [], uniforms, reflect() {} }
  const warnings = []
  const life = home(
    view,
    pos,
    (t) => warnings.push(t),
    () => {},
  )
  life.setup(scheme, 'glazed')
  function action(id) {
    const a = life.local().find((t) => t.id === id)
    assert.ok(a, id + ' should be present')
    life.run(a)
    settle()
  }
  function settle() {
    for (let i = 0; i < 15; i++) life.update(0.1)
  }
  return { action, settle, life, uniforms, pos, warnings, scene }
}
for (const scheme of ['minimal', 'oak']) {
  test(scheme + ' / a chair moved sideways keeps its contact, seat and footprint together', () => {
    const { life, pos, uniforms, settle, action } = simulation(scheme)
    const a = life.actions.find((a) => a.id === 'chair0')
    const dx = -0.55,
      dz = -0.39
    assert.ok(life.moveChair(a, dx, dz))
    settle()
    const x = a.point[0] + dx,
      z = a.point[2] + dz
    assert.ok(!clear(x, z, scheme))
    assert.equal(uniforms.chairDrift.value.x, dz)
    action('dine0')
    assert.equal(pos.x, x)
    assert.equal(pos.z, z)
    assert.ok(!life.moveChair(a, 0, 0))
    life.stand()
    action('chair0')
    assert.equal(life.value(a.id), 0)
    assert.ok(clear(x, z, scheme))
    life.reset()
    assert.equal(uniforms.chairDrift.value.x, 0)
    life.setup(null, 'open')
  })
  test(scheme + ' / each actuator has physical parts and every space has a control', () => {
    const actions = catalog(scheme)
    const pieces = interior(scheme)
      .flatMap((g) => g.pieces)
      .concat(enclosure())
    const keys = new Set(pieces.map((p) => p.action).filter(Boolean))
    assert.equal(new Set(actions.map((a) => a.id)).size, actions.length)
    for (const a of actions) {
      if (a.curtain) {
        assert.ok(keys.delete(a.id + 'L') && keys.delete(a.id + 'R'), a.id)
        assert.ok(target(a, 1, 'L').intersectsBox(target(a, 1, 'R')))
      }
      if (a.pivot || a.delta || a.blind) assert.ok(keys.delete(a.id), a.id)
    }
    assert.deepEqual([...keys], [])
    const { life, pos } = simulation(scheme)
    for (const { id } of rooms) {
      Object.assign(pos, spawn(id, scheme))
      assert.ok(life.local().length)
      assert.ok(clear(pos.x, pos.z, scheme), 'spawn ' + id)
    }
    life.setup(null, 'open')
  })
  test(
    scheme + ' / actions move obstacles, block an occupied sweep and restore safe standing',
    () => {
      const { action, life, pos, warnings, settle } = simulation(scheme)
      Object.assign(pos, { x: 4.65, z: 4.95 })
      action('chair2')
      assert.equal(warnings.length, 1)
      assert.ok(clear(4.65, 4.95, scheme))
      Object.assign(pos, { x: 5.02, z: 4.95 })
      action('chair2')
      assert.ok(!clear(4.65, 4.95, scheme))
      action('dine2')
      assert.equal(life.seat.id, 'dine2')
      action('chair2')
      assert.equal(warnings.length, 2)
      life.stand()
      assert.ok(clear(pos.x, pos.z, scheme))
      action('chair2')
      assert.ok(clear(4.65, 4.95, scheme))
      Object.assign(pos, spawn(8, scheme))
      action('door106')
      Object.assign(pos, { x: 11.07, z: 3.46 })
      move(pos, 0, -1.2)
      assert.ok(pos.z > 3)
      action('door106')
      move(pos, 0, -1.2)
      assert.ok(pos.z < 2.8)
      life.setup(null, 'open')
      settle()
    },
  )
  test(scheme + ' / evening, film, shade, wet rooms and resets', () => {
    const { life, uniforms, action, settle, pos, scene } = simulation(scheme)
    life.choose(periods.indexOf('观影'))
    settle()
    assert.equal(uniforms.accent.value.x, 1)
    assert.equal(uniforms.daylight.value, 0)
    assert.equal(uniforms.circuits.value[2].y, 0)
    assert.ok(uniforms.circuits.value[2].x < 0.15)
    life.choose(0)
    settle()
    life.dim(0.45)
    life.tint(0.3)
    settle()
    assert.equal(uniforms.circuits.value[2].y, 0.45)
    assert.equal(uniforms.warmth.value, 0.3)
    for (const [room, id] of [
      [10, 'bathSink'],
      [12, 'suiteRain'],
      [4, 'sink'],
      [3, 'laundry'],
    ]) {
      Object.assign(pos, spawn(room, scheme))
      action(id)
      assert.ok(life.update(0.01))
      action(id)
      assert.ok(!life.update(0.01))
    }
    life.setup(scheme, 'open')
    assert.ok(!life.local().some((a) => a.sash))
    life.reset()
    settle()
    assert.equal(uniforms.circuits.value[2].y, 1)
    assert.equal(scene.children.length, 1)
    life.setup(null, 'open')
    assert.equal(scene.children.length, 0)
  })
  test(scheme + ' / each station and variant is a real 2:1 WebP at its advertised size', () => {
    stops.forEach((stop, id) => {
      const verify = (suffix, width) => {
        const data = readFileSync(
          new URL('../public/tour/' + scheme + '-' + id + suffix + '.webp', import.meta.url),
        )
        assert.equal(data.toString('ascii', 12, 16), 'VP8 ')
        assert.equal(data.readUInt16LE(26), width)
        assert.equal(data.readUInt16LE(28), width / 2)
      }
      verify('', 4096)
      if (hasBalcony(id)) verify('-alt', 4096)
      if (hasHD(scheme, id)) verify('-hd', 8192)
    })
  })
}
