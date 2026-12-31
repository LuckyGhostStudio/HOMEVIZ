import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { joint } from '../src/play/avatar.js'
import { posture, shortTurn } from '../src/play/pose.js'
import { select, syncTarget } from '../src/play/focus.js'
import { loadPhysics, simulate } from '../src/play/physics.js'
import { collect } from '../src/play/items.js'
import { interior } from '../src/oak/index.js'
import { catalog } from '../src/life/catalog.js'

import { hands } from '../src/play/handling.js'
import { findSpace } from '../src/play/step.js'
import { canSweep, rect, transform, target } from '../src/life/motion.js'
import { clear, liveLayout, spawn } from '../src/motion.js'
const v = (...args) => new T.Vector3(...args)
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' != ' + b)

test('arm IK preserves both link lengths at singularities and outside reach', () => {
  for (const dest of [v(0, 0.2, -0.16), v(), v(0.1, 0.2, 0.3), v(1, 3, 1), v(0, -0.23, 0)]) {
    const elbow = joint(v(), dest, v(0, -1, 0), 0.309, 0.267)
    near(elbow.length(), 0.309)
    near(elbow.distanceTo(dest), 0.267)
  }
})
test('posture interpolates the short way through north and can be interrupted', () => {
  const pos = spawn(11, 'minimal')
  pos.heading = Math.PI * 2 - 0.17
  const life = {}
  const pose = posture(pos, life, { eye: 1.6, effects: true })
  near(shortTurn(pos.heading, 0.17), 0.34)
  pose.change(() => {
    life.seat = { id: 'mainBed', seat: [0, 0, 0, 1.24] }
    pos.heading = 0.17
  }, 0.6)
  near(pose.sample().y, 1.6)
  pose.tick(0.3)
  near(pose.sample().heading, 2 * Math.PI)
  near(pose.sample().y, 1.42)
  pose.tick(0.3)
  pose.lie()
  pose.tick(0.75)
  near(pose.sample().y, 0.79)
  pose.change(() => (life.seat = null), 0.6)
  pose.tick(0.6)
  near(pose.sample().y, 1.6)
  assert.equal(pose.lying, false)
})
test('aim follows a sliding chair even at constant extension and never reuses an old hit', () => {
  const action = catalog('minimal').find((a) => a.id === 'chair2')
  const c = { action, range: 2.12, box: target(action, 0) }
  const eye = v(5.25, 0.62, action.point[2])
  const ray = new T.Ray(eye, v(-1, 0, 0))
  syncTarget(c, 1)
  const inverse = c.inverse
  const first = select(ray, [c])
  assert.ok(first)
  syncTarget(c, 1)
  assert.equal(c.inverse, inverse)
  action.delta = [0.46, 0, -0.62]
  syncTarget(c, 1)
  assert.notEqual(c.inverse, inverse)
  assert.equal(select(ray, [c]), null)
  eye.z -= 0.62
  const next = select(ray, [c])
  near(first.point.z - next.point.z, 0.62)
  syncTarget(c, 0)
  assert.equal(select(ray, [c]), null)
  eye.z += 0.62
  assert.ok(select(ray, [c]))
})

test('a soft reticle assists small items without reaching through a wall or closed cabinet', () => {
  const action = { id: 'test' }
  const eye = v(2.26, 1.15, 4.31)
  const ray = new T.Ray(eye, v(-1, 0, 0))
  const item = {
    action,
    small: true,
    range: 1.85,
    box: new T.Box3().setFromCenterAndSize(v(1.29, 1.15, 4.31), v(0.07, 0.15, 0.07)),
  }
  assert.equal(select(ray, [item]), null)
  item.box.translate(v(0, 0, 0.8))
  eye.z = 5.21
  assert.equal(select(ray, [item])?.action.id, 'test')
  assert.equal(
    select(ray, [item], undefined, () => true),
    null,
  )
  const a = catalog('minimal').find((a) => a.id === 'fridge')
  const c = { action: a, range: 2, box: target(a, 0), matrix: transform(a, 0.55) }
  assert.ok(select(new T.Ray(v(1.54, 1.2, 4.03), v(-1, 0, 0)), [c]))
})
for (const scheme of ['minimal', 'oak']) {
  test(
    scheme + ' / separable household objects retain real scale, bounds and material data',
    () => {
      const loose = new Map()
      for (const g of interior(scheme))
        for (const p of g.pieces) {
          if (!p.item) continue
          if (!loose.has(p.item)) loose.set(p.item, [])
          loose.get(p.item).push({ g: p.g, rgb: [128, 128, 128] })
        }
      const items = collect({ loose }, scheme, new T.MeshBasicMaterial())
      assert.ok(items.length > 30)
      assert.equal(items.filter((a) => a.kind === 'can').length, 15)
      for (const item of items) {
        assert.ok(item.size.toArray().every((d) => d > 0.009 && d < 0.38))
        assert.ok(item.start.y > 0 && item.start.y < 2.55)
        near(item.mesh.geometry.boundingBox.getCenter(v()).length(), 0)
      }
    },
  )
}
test('Rapier drop, support ray, swept carry, partial door, collision and reset', async () => {
  const R = await loadPhysics()
  const door = catalog('minimal').find((a) => a.id === 'fridge')
  let value = 0
  const counter = new T.Box3(v(0.13, 0.7, 4.67), v(0.74, 0.88, 5.2))
  const inventory = {
    loose: new Map(),
    solids: [{ box: counter }, { action: 'fridge', box: target(door, 0) }],
  }
  const items = collect(inventory, 'minimal', new T.MeshBasicMaterial())
  const [remote] = items
  remote.shadow = new T.Object3D()
  const impacts = []
  const sim = simulate(
    R,
    inventory,
    items,
    { actions: [door], value: (id) => (id === 'fridge' ? value : 0) },
    (o, d) => impacts.push(d),
  )
  const down = v(0, -1, 0)
  const hit = sim.ray(v(0.45, 1.33, 4.89), down, 1)
  near(hit.point.y, 0.88)
  const start = v(1.4, 1.32, 4.37),
    dir = v(-1, 0, 0)
  const closed = sim.ray(start, dir, 1)
  assert.equal(closed.id, 'fridge')
  const sight = new T.Ray(start, dir)
  assert.ok(sim.block(sight, 1, { action: remote }))
  assert.ok(!sim.block(sight, 1, { action: door }))
  assert.ok(sim.carried({ origin: start, direction: dir, radius: 0.04 }) < closed.d)
  value = 0.6
  sim.tick(1 / 60)
  assert.notEqual(sim.ray(start, dir, 1)?.id, 'fridge')
  assert.ok(!sim.block(sight, 1, { action: remote }))
  sim.grab(remote)
  assert.ok(sim.freeAt(remote, v(0.46, 0.901, 4.89), 0))
  assert.ok(!sim.freeAt(remote, v(0.46, 0.88, 4.89), 0))
  sim.release(remote, v(0.46, 1.33, 4.89), new T.Quaternion(), v())
  for (let i = 0; i < 220; i++) sim.tick(1 / 60)
  assert.ok(impacts.length > 0)
  assert.ok(Math.abs(remote.mesh.position.y - 0.891) < 0.005)
  assert.ok(!sim.tick(1 / 60))
  sim.reset()
  near(remote.mesh.position.distanceTo(remote.start), 0)
  sim.free()
})

test('a kitchen visitor can step beside the fridge without entering the wall', () => {
  const a = catalog('minimal').find((a) => a.id === 'fridge')
  const p = spawn(4, 'minimal')
  liveLayout(p.scheme, [rect(a, 0)])
  assert.ok(!canSweep(a, 0, 1, p))
  const step = findSpace(p, a, 0, 1)
  assert.ok(step)
  const end = { x: step.x + step.dx, z: step.z + step.dz }
  assert.ok(canSweep(a, 0, 1, end))
  for (let i = 0; i <= 20; i++)
    assert.ok(clear(step.x + (step.dx * i) / 20, step.z + (step.dz * i) / 20, p.scheme))
  liveLayout(p.scheme, null)
})

test('held drink inspection, sip and deliberate counter placement in a real physics world', async () => {
  const R = await loadPhysics()
  const surface = new T.Box3(v(0.13, 0.7, 4.67), v(0.74, 0.88, 5.2))
  const life = { actions: [], value: () => 0 }
  const cup = {
    id: 'cup',
    kind: 'cup',
    size: v(0.078, 0.128, 0.078),
    start: v(0.25, 0.947, 4.85),
    mesh: new T.Object3D(),
    shadow: new T.Object3D(),
    weight: 0.25,
  }
  cup.mesh.position.copy(cup.start)
  const sim = simulate(R, { solids: [{ box: surface }] }, [cup], life, () => {})
  const camera = new T.PerspectiveCamera()
  camera.position.set(1.31, 1.58, 4.92)
  camera.lookAt(0.5, 0.88, 4.92)
  const marker = new T.Object3D()
  const carrying = hands(camera, sim, { marker }, { cue() {} }, assert.fail)
  carrying.take(cup)
  for (let i = 0; i < 24; i++) carrying.update(1 / 60)
  assert.ok(carrying.placement && marker.visible)
  near(marker.position.x, 0.5)
  carrying.inspect()
  carrying.rotate(34, 6)
  carrying.zoom(-10)
  carrying.update(1 / 60)
  assert.ok(carrying.checking && !marker.visible)
  carrying.inspect()
  carrying.sip()
  for (let i = 0; i < 33; i++) carrying.update(1 / 60)
  assert.ok(!marker.visible)
  assert.ok(camera.position.distanceTo(cup.mesh.position) < 0.21)
  for (let i = 0; i < 40; i++) carrying.update(1 / 60)
  assert.ok(marker.visible)
  carrying.place()
  assert.ok(!carrying.held && !marker.visible)
  for (let i = 0; i < 60; i++) sim.tick(1 / 60)
  assert.ok(cup.mesh.position.distanceTo(v(0.5, 0.944, 4.92)) < 0.005)
  carrying.take(cup)
  carrying.putBack()
  near(cup.mesh.position.distanceTo(cup.start), 0)
  sim.free()
})
