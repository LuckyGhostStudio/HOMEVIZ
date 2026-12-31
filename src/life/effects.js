import * as T from 'three'

// The only continuously animated objects. Stop requesting frames when off.
export function effects(scene, actions) {
  const group = new T.Group()
  scene.add(group)
  const water = new T.MeshBasicMaterial({
    color: 0xaddcf2,
    opacity: 0.52,
    transparent: true,
    depthWrite: false,
  })
  const byId = new Map()
  for (const a of actions) {
    if (!a.stream) continue
    const [x, y, z, stop] = a.stream,
      rain = y > 2,
      count = rain ? 29 : 1
    const g = new T.CylinderGeometry(rain ? 0.0024 : 0.006, rain ? 0.001 : 0.004, y - stop, 6)
    const mesh = new T.InstancedMesh(g, water, count)
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4,
        r = 0.105 * Math.sqrt(i / count)
      mesh.setMatrixAt(
        i,
        new T.Matrix4().makeTranslation(
          x + r * Math.cos(angle),
          (y + stop) / 2,
          z + r * Math.sin(angle),
        ),
      )
    }
    group.add(mesh)
    byId.set(a.id, mesh)
  }
  const fan = new T.Group()
  fan.position.set(9.914, 0.377, -0.192)
  for (let i = 0; i < 5; i++) {
    const geo = new T.SphereGeometry(1, 14, 10)
      .scale(0.008, 0.12, 0.046)
      .translate(0, 0.133, 0)
      .rotateX((i * 2 * Math.PI) / 5)
    fan.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x737678 })))
  }
  group.add(fan)
  return {
    group,
    update(t, values, room) {
      let active = false
      for (const [key, obj] of byId) {
        obj.visible = values[key] > 0.5
        if (obj.visible && actions.find((a) => a.id === key).room === room) active = true
      }
      water.opacity = 0.49 + 0.14 * Math.sin(t * 31)
      if (values.fan && room === 7) {
        fan.rotation.x = t * 11
        active = true
      }
      return active
    },
    dispose() {
      scene.remove(group)
      group.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
    },
  }
}
