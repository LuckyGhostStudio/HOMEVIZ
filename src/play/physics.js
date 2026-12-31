// Separate metre-scale physics for portable objects. The existing surveyed
// walking disc remains authoritative for doors, jumps and room boundaries.
import { Quaternion, Vector3 } from 'three'
import { fixedSurfaces } from './items.js'
import { transform } from '../life/motion.js'

let ready
export function loadPhysics() {
  return (ready ??= import('@dimforge/rapier3d-compat').then(async ({ default: R }) => {
    await R.init()
    return R
  }))
}
const v = () => new Vector3()
const down = new Vector3(0, -1, 0)
export function simulate(R, inventory, items, life, impact) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = 1 / 60
  world.maxCcdSubsteps = 3
  const sight = new R.Ray(v(), v())
  const movers = new Map()
  const mapping = new Map()
  const solids = fixedSurfaces(inventory)
  for (const { box, round, action } of solids) {
    const h = box.getSize(v()).multiplyScalar(0.5),
      c = box.getCenter(v())
    const shape = round
      ? R.ColliderDesc.cylinder(Math.max(0.004, h.y), h.x)
      : R.ColliderDesc.cuboid(Math.max(0.003, h.x), Math.max(0.003, h.y), Math.max(0.003, h.z))
    shape.setTranslation(c.x, c.y, c.z).setFriction(0.85)
    if (action && !movers.has(action)) {
      const data = life.actions.find((a) => a.id === action)
      if (data)
        movers.set(action, {
          data,
          body: world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()),
          last: NaN,
        })
    }
    const collider = world.createCollider(shape, movers.get(action)?.body)
    if (action) mapping.set(collider.handle, action)
  }
  const dynamic = R.RigidBodyType.Dynamic
  const active = new Set()
  let time = 0
  for (const a of items) {
    const h = a.size.clone().multiplyScalar(0.5)
    a.onTable =
      a.start.x > 6.78 &&
      a.start.x < 7.61 &&
      a.start.z > 4.75 &&
      a.start.z < 6.32 &&
      a.start.y < 0.56
    const c = ['cup', 'can', 'bowl'].includes(a.kind)
      ? R.ColliderDesc.cylinder(h.y, Math.min(h.x, h.z))
      : R.ColliderDesc.cuboid(h.x, h.y, h.z)
    a.body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(...a.start.toArray()))
    a.body.enableCcd(true)
    a.body.setAngularDamping(1.32)
    a.collider = world.createCollider(
      c.setFriction(0.68).setMass(a.weight).setRestitution(0.12),
      a.body,
    )
    mapping.set(a.collider.handle, a.id)
  }
  function moving() {
    let changed = false
    for (const [id, m] of movers) {
      const now = life.value(id)
      if (now === m.last && m.offset === m.data.delta) continue
      m.offset = m.data.delta
      const mat = transform(m.data, now)
      const q = new Quaternion().setFromRotationMatrix(mat)
      const p = v().setFromMatrixPosition(mat)
      if (!Number.isFinite(m.last)) {
        m.body.setTranslation(p, true)
        m.body.setRotation(q, true)
      }
      m.body.setNextKinematicTranslation(p)
      m.body.setNextKinematicRotation(q)
      if (id === 'coffee') {
        for (const a of items)
          if (a.onTable && !a.used) {
            a.mesh.position.copy(a.start).add(p)
            a.body.setTranslation(a.mesh.position, true)
            a.shadow.position.x = a.mesh.position.x
            a.shadow.position.z = a.mesh.position.z
          }
      }
      m.last = now
      changed = true
    }
    return changed
  }
  function ray(origin, direction, range, skip) {
    const rh = new R.Ray(origin, direction)
    const result = world.castRayAndGetNormal(rh, range, true, undefined, undefined, skip?.collider)
    if (result)
      return {
        point: v().copy(rh.pointAt(result.timeOfImpact)),
        normal: result.normal,
        d: result.timeOfImpact,
        id: mapping.get(result.collider.handle),
      }
  }
  function shade(a) {
    const hit = ray(a.mesh.position, down, a.size.y * 0.5 + 0.16, a)
    a.shadow.visible = !!hit
    if (hit) a.shadow.position.copy(hit.point).addScaledVector(down, -0.003)
  }
  function home(a) {
    a.body.setBodyType(R.RigidBodyType.Fixed, true)
    a.body.setEnabled(true)
    const start = a.start.clone()
    if (a.onTable) start.z -= 0.38 * life.value('coffee')
    a.body.setTranslation(start, true)
    a.body.setRotation(new Quaternion(), true)
    a.mesh.position.copy(start)
    a.mesh.quaternion.identity()
    a.used = false
    a.speed = 0
    active.delete(a)
    shade(a)
  }
  function release(a, point, rotation, velocity) {
    a.body.setBodyType(dynamic, true)
    a.body.setEnabled(true)
    a.body.setTranslation(point, true)
    a.body.setRotation(rotation, true)
    a.body.setLinvel(velocity, true)
    a.body.setAngvel(v(), true)
    a.body.wakeUp()
    active.add(a)
    a.used = true
    a.quiet = 0
    a.speed = 0
  }
  function grab(a) {
    a.body.setEnabled(false)
    a.used = true
    a.shadow.visible = false
    active.delete(a)
  }
  function tick(dt) {
    const move = moving()
    if (!move && !active.size) return false
    time += Math.min(0.067, dt)
    const steps = Math.max(Number(move), Math.floor(time * 60))
    time = Math.max(0, time - steps / 60)
    for (let i = 0; i < steps; i++) world.step()
    for (const a of active) {
      const p = a.body.translation()
      if (p.y < -1 || p.y > 4 || !Number.isFinite(p.x)) {
        home(a)
        continue
      }
      a.mesh.position.copy(p)
      a.mesh.quaternion.copy(a.body.rotation())
      const velocity = a.body.linvel()
      const speed = velocity.y
      const rotation = a.body.angvel()
      const slow = (u, t) => u.x * u.x + u.y * u.y + u.z * u.z < t
      a.quiet = slow(velocity, 0.00012) && slow(rotation, 0.008) ? (a.quiet || 0) + steps : 0
      if (a.quiet > 10) a.body.sleep()
      if (a.speed < -0.55 && speed > a.speed * 0.32) impact(a, Math.min(1, -a.speed * 0.28))
      a.speed = speed
      shade(a)
      if (a.body.isSleeping()) active.delete(a)
    }
    for (const a of items)
      if (a.used && a.body.isEnabled() && !a.body.isSleeping() && !active.has(a)) {
        a.quiet = 0
        active.add(a)
      }
    return true
  }
  moving()
  world.step()
  items.forEach(shade)
  return {
    ray,
    grab,
    release,
    tick,
    home,
    block(r, d, c) {
      // Occlusion only needs a collider handle and distance. Reserve normals
      // and world-space hit points for object placement and contact shadows.
      sight.origin = r.origin
      sight.dir = r.direction
      const hit = world.castRay(sight, d, true)
      if (!hit || hit.timeOfImpact >= d - 0.074) return false
      const id = mapping.get(hit.collider.handle)
      return id !== c.action.id && id !== c.action.requires
    },
    freeAt(a, p, turn) {
      const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn)
      return !world.intersectionWithShape(p, q, a.collider.shape, undefined, undefined, a.collider)
    },
    carried(a) {
      // Sweep a compact volume from the eye to prevent passing through glass
      // or walls even if the player quickly turns against the surface.
      const length = a.direction.length()
      const hit = world.castShape(
        a.origin,
        new Quaternion(),
        a.direction,
        new R.Ball(a.radius),
        0,
        1,
        true,
      )
      return hit ? Math.max(0.08, length * hit.time_of_impact - 0.012) : length
    },
    reset() {
      for (const [id, m] of movers) {
        m.data = life.actions.find((a) => a.id === id)
        m.last = NaN
      }
      moving()
      items.forEach(home)
      world.step()
    },
    free() {
      world.free()
    },
  }
}
