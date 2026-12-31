import * as T from 'three'
import { sculpt, v, blob } from './sculpt.js'
import { roomAt } from '../places.js'
import { boxes } from '../house.js'

export function collect(inventory, scheme, material) {
  const list = []
  function portable(name, kind, p) {
    const mesh = p.mesh(material)
    const box = mesh.geometry.boundingBox
    const start = box.getCenter(v())
    const size = box.getSize(v())
    mesh.geometry.translate(-start.x, -start.y, -start.z)
    mesh.position.copy(start)
    mesh.name = name
    const id = 'item' + list.length
    list.push({
      id,
      kind,
      name,
      mesh,
      size,
      start,
      portable: true,
      room: roomAt(start.x, start.z)?.id,
      weight: kind === 'book' ? 0.46 : kind === 'remote' ? 0.09 : 0.28,
    })
  }
  for (const [{ name, kind }, parts] of inventory.loose) {
    const p = sculpt()
    for (const { g, rgb } of parts) p.add(g, rgb)
    if (kind === 'can') {
      const box =
        parts[0].g.boundingBox ?? (parts[0].g.computeBoundingBox(), parts[0].g.boundingBox)
      const { x, y, z } = box.getCenter(v())
      p.link(0xd8d7ce, [x, y + 0.078, z], [x, y + 0.083, z], 0.037)
      p.link(0xc9c7bd, [x, y - 0.081, z], [x, y - 0.075, z], 0.038)
      p.box(0x797875, [x, y + 0.084, z], [0.019, 0.003, 0.011])
      p.link(0xc56038, [x, y - 0.028, z], [x, y + 0.024, z], 0.041)
      p.link(0xf2dcc0, [x, y + 0.029, z], [x, y + 0.035, z], 0.041)
    }
    portable(name, kind, p)
  }
  const p = sculpt()
  const x = scheme === 'minimal' ? 6.985 : 7.004,
    z = 5.544,
    y = scheme === 'minimal' ? 0.368 : 0.335
  p.box(0x20242a, [x, y, z], [0.17, 0.021, 0.049], 0.009)
  p.box(0xbb4c37, [x + 0.068, y + 0.011, z + 0.012], [0.009, 0.004, 0.011])
  p.link(0x8e9497, [x + 0.03, y + 0.01, z], [x + 0.03, y + 0.014, z], 0.017)
  p.link(0x26262a, [x + 0.03, y + 0.011, z], [x + 0.03, y + 0.015, z], 0.012)
  for (let i = 0; i < 4; i++)
    for (const k of [-1, 0, 1])
      p.box(
        i === 0 ? 0x9ea1a2 : 0x4b4e51,
        [x - 0.005 - i * 0.017, y + 0.011, z + 0.013 * k],
        [0.01, 0.004, 0.009],
      )
  portable('遥控器', 'remote', p)
  return list
}

// Existing plates and their equivalent placements at previously unwired doors.
// Coordinates use the room's finished face and the normal of the switch.
const positions = [
  [0, 3.79, 0.59, 1],
  [1, 5.305, 2.828, 2],
  [2, 7.846, 3.085, -1],
  [3, 3.045, 7.51, -1],
  [4, 1.694, 4.244, 2],
  [5, 10.6, 1.91, 0],
  [6, 9.209, 2.92, 1],
  [7, 7.613, -0.101, 0],
  [8, 11.788, 3.08, -1],
  [9, 11.37, 4.28, -1],
  [10, 7.423, 2.679, 2],
  [11, 12.38, 4.29, 0],
  [12, 13.692, 1.104, 0],
  [11, 15.715, 4.239, 2],
  [11, 15.715, 6.775, 2],
]
export function switches(group, material) {
  return positions.map(([room, x, z, quarter], index) => {
    const yaw = (quarter * Math.PI) / 2
    const p = sculpt()
    p.box(0xaba69a, [0.02, 0, 0], [0.026, 0.106, 0.112], 0.004)
    p.box(0xf2ece0, [0.032, 0, 0], [0.014, 0.1, 0.106], 0.004)
    p.box(0xe5ded1, [0.042, 0, 0], [0.012, 0.082, 0.085], 0.004)
    const mesh = p.mesh(material)
    mesh.position.set(x, 1.28, z)
    mesh.rotation.y = yaw
    const indicator = new T.Mesh(
      new T.BoxGeometry(0.003, 0.004, 0.024),
      new T.MeshBasicMaterial({ color: 0xffd399 }),
    )
    indicator.position.set(0.049, 0.022, 0)
    mesh.add(indicator)
    group.add(mesh)
    mesh.updateMatrix()
    return {
      id: 'switch' + index,
      room,
      switch: true,
      mesh,
      indicator,
      name: '主灯',
      point: v(0.049, 0, 0).applyMatrix4(mesh.matrix).toArray(),
      size: [0.14, 0.15, 0.14],
    }
  })
}
export function content(inventory, scheme, scene, material) {
  const group = new T.Group()
  const items = collect(inventory, scheme, material)
  const plates = switches(group, material)
  const shadow = blob()
  items.forEach((a) => {
    a.shadow = shadow.clone()
    a.shadow.scale.set(a.size.x * 0.94, a.size.z * 0.95, 1)
    group.add(a.mesh, a.shadow)
  })
  const led = new T.Mesh(
    new T.BoxGeometry(0.009, 1.075, 0.009),
    new T.MeshBasicMaterial({ color: 0xe2f7ff }),
  )
  led.position.set(0.615, 1.345, 4.486)
  group.add(led)
  const marker = new T.Mesh(
    new T.RingGeometry(0.053, 0.059, 32),
    new T.MeshBasicMaterial({
      color: 0xfff2cf,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  )
  marker.rotation.x = -Math.PI / 2
  marker.visible = false
  group.add(marker)
  scene.add(group)
  return {
    items,
    plates,
    group,
    marker,
    led,
    dispose() {
      scene.remove(group)
      const sources = new Set()
      group.traverse((m) => {
        if (!m.isMesh) return
        sources.add(m.geometry)
        if (m.material !== material) sources.add(m.material)
      })
      sources.forEach((s) => s.dispose())
    },
  }
}
export function fixedSurfaces(inventory) {
  const solids = inventory.solids.slice()
  for (const { mat, bounds: b } of boxes) {
    if (['ceil', 'gasket', 'bolt'].includes(mat) || b[1] > 2.45) continue
    const box = new T.Box3(v().fromArray(b), v().fromArray(b, 3))
    if (mat === 'wet') box.max.y = -0.016
    solids.push({ box })
  }
  return solids
}
