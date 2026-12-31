import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { rig } from '../src/play/rig.js'
import { hands } from '../src/play/handling.js'
import { mirrorFor, visibility } from '../src/oak/mirrors.js'

// Exercise the shipped skin and bind matrices in Node. Only image decoding
// requires a browser. No stand-in skeleton or guessed bone lengths.
const loader = new GLTFLoader()
loader.register(() => ({ name: 'noImages', loadTexture: () => Promise.resolve(new T.Texture()) }))
const file = readFileSync(new URL('../src/assets/visitor/visitor.glb', import.meta.url))
const { scene } = await loader.parseAsync(
  file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
  '',
)
const player = rig(scene)
const camera = new T.PerspectiveCamera(67, 1.6, 0.025, 100)
const skin = (name) => player.root.children.find((o) => o.material?.name === name)
const body = skin('body')
const bone = (name) => player.root.getObjectByName('Bip01_' + name)
const pos = (name) => bone(name).getWorldPosition(new T.Vector3())
const stand = { heading: 0, pitch: 0, blend: 0, recline: 0, level: 0 }
function update(height = 1.6, pose = stand, contact) {
  camera.position.y = height
  player.update(camera, pose, 1 / 60, contact, 0, pose.level > 0)
  player.root.updateMatrixWorld(true)
}

test('one visible body mesh, with hair and head only on the reflection layer', () => {
  assert.ok(file.length < 4 * 1024 * 1024)
  assert.equal(body.skeleton.bones.length, 80)
  assert.equal(body.layers.mask, 4)
  for (const name of ['head', 'opacity']) assert.equal(skin(name).layers.mask, 2)
  assert.ok(body.material.normalMap && skin('head').material.normalMap)
  assert.ok(body.geometry.index.count / 3 < 20000)
})

test('feet reach the floor and a jump raises the whole body without stretching it', () => {
  update()
  body.computeBoundingBox()
  const box = body.boundingBox.clone().applyMatrix4(body.matrixWorld)
  assert.ok(Math.abs(box.min.y) < 0.005)
  assert.ok(box.max.y > 1.46 && box.max.y < 1.6)
  const scale = player.root.scale.y
  const y = pos('R_Foot').y
  update(1.91, { ...stand, level: 0.31 })
  assert.equal(player.root.scale.y, scale)
  assert.ok(pos('R_Foot').y - y > 0.31)
  update(1.15, { ...stand, blend: 1 })
  assert.ok(pos('R_Calf').z < pos('R_Thigh').z - 0.3)
  update(0.79, { ...stand, blend: 1, recline: 1 })
  assert.ok(pos('R_Foot').z < pos('Head').z - 1.3)
})

test('reach and finger placement follow the held prop through turns, pitch and zoom', () => {
  const physics = { ray() {}, carried: ({ direction }) => direction.length(), grab() {} }
  const carry = hands(camera, physics, { marker: {} }, { cue() {} }, assert.fail)
  camera.position.set(3.6, 1.6, 4.5)
  const heading = 2.25
  for (const kind of ['can', 'remote']) {
    const item = {
      kind,
      mesh: new T.Object3D(),
      size: kind === 'can' ? new T.Vector3(0.08, 0.16, 0.08) : new T.Vector3(0.17, 0.025, 0.049),
    }
    carry.take(item)
    for (const pitch of [-1.28, -0.75, 0, 1.15]) {
      camera.rotation.set(pitch, -heading, 0, 'YXZ')
      const grip = carry.update(0.32)
      const d = camera.position.distanceTo(item.mesh.position)
      update(1.6, { ...stand, heading, pitch }, grip)
      assert.ok(pos('R_Hand').distanceTo(grip.point) < 0.001)
      assert.ok(camera.position.distanceTo(item.mesh.position) <= d + 0.00001)
      const thumb = item.mesh.worldToLocal(pos('R_Finger02'))
      const index = item.mesh.worldToLocal(pos('R_Finger12'))
      if (kind === 'can') {
        assert.ok(thumb.z > 0.04 && thumb.z < 0.06)
        assert.ok(index.z < -0.04 && index.z > -0.06)
      } else {
        assert.ok(thumb.z > 0 && index.z < 0 && thumb.y > 0)
      }
      carry.zoom(500)
    }
  }
})

test('mirrors retain reflected objects behind the viewer and exclude objects outside the glass', () => {
  for (const sign of [-1, 1]) {
    const x = sign === 1 ? 5.54 : 5.25
    const z = 2.37
    const mirror = mirrorFor(
      new T.PlaneGeometry(0.65, 0.95).rotateY((sign * Math.PI) / 2).translate(x, 1.55, z),
    )
    const group = new T.Group()
    const batch = (dz) =>
      new T.Mesh(new T.BoxGeometry(0.06, 0.16, 0.06).translate(x + sign * 0.85, 1.55, z + dz))
    const seen = batch(0.12),
      outside = batch(1.33)
    group.add(mirror, seen, outside)
    group.updateMatrixWorld(true)
    const view = new T.PerspectiveCamera(65, 1, 0.025, 100)
    view.position.set(x + sign * 0.52, 1.55, z)
    view.lookAt(x, 1.55, z)
    const prepare = visibility(group, [mirror], { value: 1 })
    prepare(view)
    assert.ok(mirror.visible && seen.visible)
    assert.equal(outside.visible, false)
    view.lookAt(x + sign * 2, 1.55, z)
    prepare(view)
    assert.equal(mirror.visible, false)
  }
})
