import { blob } from './sculpt.js'
import { ground } from '../motion.js'
import { rig } from './rig.js'
export { joint } from './rig.js'

export function avatar(scene, invalidate, notify) {
  const shadow = blob()
  shadow.scale.set(0.32, 0.43, 1)
  shadow.layers.set(2)
  shadow.visible = false
  scene.add(shadow)
  let visitor,
    loading,
    visible = false
  function show(on) {
    visible = on
    if (on && !visitor && !loading) {
      loading = import('./visitor.js')
        .then((m) => m.visitor())
        .then((model) => {
          visitor = rig(model)
          visitor.root.visible = visible
          scene.add(visitor.root)
          invalidate()
        })
        .catch((e) => {
          loading = null
          console.error(e)
          notify('人物模型未载入，可切换生活模式重试')
        })
    }
    if (visitor) visitor.root.visible = visible
    if (!on) {
      shadow.visible = false
      visitor?.reset()
    }
  }
  function update(camera, pose, dt, contact, scheme, air) {
    if (!visitor || !visible) return
    const p = camera.position,
      y = ground(p.x, p.z, scheme)
    shadow.visible = !pose.blend
    shadow.position.set(p.x, y + 0.022, p.z)
    visitor.update(camera, pose, dt, contact, y, air)
  }
  return { update, show }
}
