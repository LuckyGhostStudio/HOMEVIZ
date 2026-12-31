import { Quaternion, Vector3, MathUtils, Euler } from 'three'
const v = (...args) => new Vector3(...args)
const forward = v(0, 0, -1)
export function hands(camera, physics, content, sound, notify) {
  let held,
    until = 0,
    from,
    turn = 0,
    tilt = 0,
    distance = 0.45,
    checking = false,
    drink = 0,
    landing
  const { marker } = content
  function take(a) {
    if (!physics) return notify('物理场景正在准备')
    physics.grab(a)
    held = a
    checking = false
    distance = 0.45
    tilt = turn = 0
    from = a.mesh.position.clone()
    until = 0.3
    sound.cue('cloth', from.toArray(), 0.6)
  }
  function place(drop = false) {
    if (!held) return
    const a = held
    const flat = !drop && landing
    const pos = flat ? landing : a.mesh.position.clone()
    const rotation = flat
      ? new Quaternion().setFromAxisAngle(v(0, 1, 0), turn)
      : a.mesh.quaternion.clone()
    physics.release(a, pos, rotation, v(0, -0.07, 0))
    sound.cue(a.kind, pos.toArray(), 0.69)
    a.mesh.position.copy(pos)
    a.mesh.quaternion.copy(rotation)
    marker.visible = false
    landing = null
    drink = until = 0
    checking = false
    held = null
  }
  function update(dt) {
    if (!held) return
    const p = camera.position,
      q = camera.quaternion
    const ratio = Math.min(1, camera.aspect / 0.91)
    const aim = forward.clone().applyQuaternion(q)
    const ref = physics.ray(p, aim, 2.22, held)
    landing = null
    if (!checking && !drink && ref?.normal.y > 0.83 && ref.d > 0.32) {
      const center = ref.point.clone()
      center.y += held.size.y / 2 + 0.007
      if (physics.freeAt(held, center, turn)) {
        marker.position.copy(ref.point)
        marker.position.y += 0.004
        landing = center
      }
    }
    marker.visible = !!landing
    const sip = drink ? Math.sin((Math.PI * drink) / 1.07) : 0
    const offset = checking ? v(0, -0.01, -distance) : v(0.164 * ratio, -0.137, -distance)
    offset.lerp(v(0.03, -0.054, -0.176), sip)
    offset.applyQuaternion(q)
    const limit = physics.carried({
      origin: p,
      direction: offset,
      radius: Math.min(0.134, held.size.length() * 0.41),
    })
    offset.setLength(Math.min(offset.length(), limit))
    const goal = p.clone().add(offset)
    until = Math.max(0, until - dt)
    drink = Math.max(0, drink - dt)
    const t = MathUtils.smoothstep(1 - until / 0.3, 0, 1)
    held.mesh.position.lerpVectors(from, goal, t)
    const yaw = new Euler().setFromQuaternion(q, 'YXZ').y
    const orient = new Quaternion().setFromEuler(
      new Euler(
        tilt + 1.09 * sip,
        yaw + turn + (held.kind === 'remote' ? Math.PI / 2 : 0),
        0,
        'YXZ',
      ),
    )
    if (checking) orient.copy(q).multiply(new Quaternion().setFromEuler(new Euler(tilt, turn, 0)))
    held.mesh.quaternion.slerp(orient, t === 1 ? 1 : 1 - Math.exp(-dt * 21))
    return {
      point: held.mesh.position
        .clone()
        .add(
          v(
            held.kind === 'remote' ? 0.048 : Math.min(0.115, held.size.x * 0.52),
            -0.024,
            0.071,
          ).applyQuaternion(q),
        ),
      weight: 1,
    }
  }
  return {
    take,
    place,
    update,
    get held() {
      return held
    },
    get busy() {
      return until > 0 || drink > 0
    },
    get checking() {
      return checking
    },
    get placement() {
      return !!landing
    },
    inspect() {
      checking = !checking
      if (!checking) tilt = turn = 0
    },
    rotate(dx, dy) {
      turn += dx * 0.012
      tilt += dy * 0.012
    },
    zoom(delta) {
      distance = MathUtils.clamp(distance + delta * 0.00045, 0.29, 0.584)
    },
    sip() {
      checking = false
      tilt = turn = 0
      drink = 1.07
      sound.cue('cloth', camera.position.toArray())
    },
    putBack() {
      if (!held) return
      physics.home(held)
      held = null
      until = drink = 0
      landing = null
      checking = marker.visible = false
    },
  }
}
