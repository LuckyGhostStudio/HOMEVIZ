import * as T from 'three'
import { sculpt, v, blob } from './sculpt.js'
import { ground } from '../motion.js'
const { sin, cos, PI } = Math
const skin = 0xcb906f,
  knuckle = 0xba7859,
  cloth = 0x405259,
  denim = 0x262c33,
  sole = 0xd4caba
const up = v(0, 1),
  forward = v(0, 0, -1)
// Two-link inverse kinematics in metres. The pole chooses the plane of
// flexion. Clamp the hand/foot itself so the arm never stretches to a prop.
export function joint(start, end, pole, a, b) {
  const d = end.clone().sub(start)
  const dist = T.MathUtils.clamp(d.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001)
  if (d.lengthSq() < 1e-10) d.set(0, -1, 0)
  d.normalize()
  end.copy(start).addScaledVector(d, dist)
  const axis = pole.clone().addScaledVector(d, -pole.dot(d))
  if (axis.lengthSq() < 1e-8) axis.crossVectors(d, Math.abs(d.y) < 0.9 ? up : forward)
  const along = (a * a + dist * dist - b * b) / (2 * dist)
  return start
    .clone()
    .addScaledVector(d, along)
    .addScaledVector(axis.normalize(), Math.sqrt(Math.max(0, a * a - along * along)))
}
function hand(side, grip) {
  const p = sculpt()
  p.round(skin, [0, 0, -0.037], [0.045, 0.024, 0.062])
  p.round(skin, [-side * 0.019, -0.007, -0.036], [0.026, 0.022, 0.04])
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0195 * side
    let a = [x, 0, -0.064 + Math.abs(i - 1) * 0.004]
    const len = [0.082, 0.089, 0.083, 0.067][i]
    for (let j = 0; j < 3; j++) {
      const r = 0.0103 - i * 0.00054 - j * 0.00087
      const k = grip ? [0.64, 1.73, 2.8][j] : 0.09 + 0.13 * j + 0.072 * i
      const h = len * [0.47, 0.3, 0.23][j]
      const b = [a[0] + x * 0.065, a[1] - sin(k) * h, a[2] - cos(k) * h]
      p.round(j ? skin : knuckle, a, [r, r, r])
      p.link(skin, a, b, r, r * 0.94)
      if (j === 2) {
        p.round(skin, b, [r * 0.94, r * 0.94, r * 0.94])
        p.round(
          0xe2af94,
          [b[0], b[1] + r * 0.88 * cos(k), b[2] - r * 0.88 * sin(k)],
          [0.005, 0.002, 0.007],
          [-k, 0, 0],
        )
      }
      a = b
    }
  }
  const tip = grip ? [-0.034 * side, -0.054, -0.068] : [-side * 0.065, -0.019, -0.075]
  const mid = [-0.052 * side, -0.014, -0.044]
  p.link(skin, [-side * 0.024, 0, -0.012], mid, 0.019, 0.014)
  p.link(skin, mid, tip, 0.014, 0.011)
  p.round(skin, mid, [0.014, 0.014, 0.014])
  p.round(skin, tip, [0.011, 0.011, 0.011])
  return p
}
function head() {
  const p = sculpt()
  p.round(skin, [0, -0.009, 0.077], [0.084, 0.116, 0.094])
  p.round(skin, [0, -0.063, 0.048], [0.068, 0.064, 0.067])
  p.round(0x251f1c, [0, 0.06, 0.089], [0.095, 0.081, 0.112])
  p.round(0x251f1c, [0, 0.014, 0.131], [0.09, 0.09, 0.073])
  p.round(0xb87d60, [0, -0.021, -0.017], [0.013, 0.023, 0.016])
  p.round(0x834436, [0, -0.064, -0.018], [0.023, 0.003, 0.003])
  for (const i of [-1, 1]) {
    p.round(skin, [i * 0.083, -0.018, 0.075], [0.013, 0.025, 0.017])
    p.round(0x342620, [i * 0.034, 0.005, -0.01], [0.011, 0.005, 0.005])
    p.round(0x412e27, [i * 0.034, 0.02, -0.008], [0.018, 0.004, 0.006], [0, -i * 0.28, -i * 0.1])
  }
  return p
}
export function avatar(scene, material) {
  const root = new T.Group()
  root.name = 'Visitor'
  scene.add(root)
  function attach(p) {
    const mesh = p.mesh(material)
    mesh.layers.set(2)
    root.add(mesh)
    return mesh
  }
  const shirt = sculpt()
  shirt.round(cloth, [0, -0.44, 0.148], [0.192, 0.329, 0.127])
  shirt.round(cloth, [0, -0.269, 0.144], [0.236, 0.105, 0.117])
  shirt.box(cloth, [0, -0.566, 0.15], [0.348, 0.297, 0.226], 0.08)
  shirt.box(0x293941, [0, -0.687, 0.15], [0.352, 0.068, 0.238], 0.031)
  shirt.round(denim, [0, -0.741, 0.148], [0.18, 0.143, 0.129])
  const torso = attach(shirt)
  const face = attach(head())
  face.layers.set(1)
  const shadow = blob()
  shadow.layers.set(2)
  scene.add(shadow)
  function limb(top, bottom, len, color, cuff = false) {
    const p = sculpt()
    p.link(color, [0, 0, 0], [0, len, 0], top, bottom)
    p.round(color, [0, 0, 0], [top, top, top])
    p.round(color, [0, len, 0], [bottom, bottom, bottom])
    if (cuff) {
      p.link(0x27363e, [0, len - 0.056, 0], [0, len - 0.014, 0], bottom + 0.009, bottom + 0.004)
      for (let i = 1; i <= 5; i++)
        p.link(
          0x3b4c52,
          [0, len - 0.016 - i * 0.007, 0],
          [0, len - 0.014 - i * 0.007, 0],
          bottom + 0.006,
          bottom + 0.006,
        )
    }
    return attach(p)
  }
  function pair(side) {
    const shoe = sculpt()
    shoe.box(sole, [0, -0.061, -0.052], [0.111, 0.029, 0.271], 0.014)
    shoe.box(0xe9e2d6, [0, -0.023, -0.051], [0.106, 0.075, 0.257], 0.036)
    shoe.round(0xafa99f, [0, 0.014, -0.026], [0.047, 0.045, 0.067])
    for (let i = 0; i < 4; i++)
      shoe.box(0xf8f4ed, [0, 0.036 - i * 0.004, -0.037 - 0.013 * i], [0.066, 0.006, 0.005])
    return {
      side,
      upper: limb(0.074, 0.053, 0.309, cloth),
      fore: limb(0.054, 0.035, 0.267, cloth, true),
      open: attach(hand(side, false)),
      closed: side > 0 ? attach(hand(side, true)) : null,
      thigh: limb(0.097, 0.071, 0.426, denim),
      calf: limb(0.068, 0.046, 0.411, denim),
      shoe: attach(shoe),
    }
  }
  const limbs = [pair(-1), pair(1)]
  function bone(mesh, a, b) {
    mesh.position.copy(a)
    mesh.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
  }
  let phase = 0,
    last,
    amplitude = 0,
    bodyHeading = 0
  function update(camera, pose, dt, contact, grip, scheme, air) {
    const { heading, pitch, blend, recline } = pose
    const p = camera.position
    const y = ground(p.x, p.z, scheme)
    const displacement = last ? Math.hypot(p.x - last.x, p.z - last.z) : 0
    const distance = displacement > 0.4 ? 0 : displacement
    if (distance < 0.0001) amplitude = 0
    if (!air) phase += (distance * PI) / 0.705
    last = p.clone()
    amplitude = T.MathUtils.damp(
      amplitude,
      air ? 0 : Math.min(1, distance / Math.max(0.0001, dt) / 1.85),
      20,
      dt,
    )
    if (!blend) bodyHeading = heading
    else bodyHeading = pose.bodyHeading ?? heading
    root.position.copy(p)
    root.rotation.set(recline * 1.44, -bodyHeading, 0, 'YXZ')
    face.rotation.set(pitch - recline * 1.44, bodyHeading - heading, 0, 'YXZ')
    const height = T.MathUtils.clamp(p.y - y, 1.03, 1.85)
    const scale = T.MathUtils.lerp(T.MathUtils.clamp(height / 1.6, 0.8, 1.14), 1, blend)
    root.scale.setScalar(scale)
    root.updateMatrixWorld()
    const sitting = blend - recline
    const crouch = Math.max(0, 1.56 - height) * (1 - blend)
    torso.rotation.z = 0.012 * amplitude * sin(phase)
    shadow.visible = !blend
    shadow.scale.set(0.32, 0.43, 1)
    shadow.position.set(p.x, y + 0.022, p.z)
    for (const leg of limbs) {
      const k = leg.side
      const stride = amplitude * k * (1 - blend)
      const hip = v(k * 0.092, -0.742, 0.145)
      const foot = v(k * 0.109, -(height - 0.082) / scale, 0.068 + sin(phase) * stride * 0.234)
      foot.y += Math.max(0, cos(phase) * stride) * 0.093 + (air ? 0.132 : 0)
      foot.lerp(v(k * 0.143, -1.058, -0.324), sitting).lerp(v(k * 0.145, -1.507, 0.04), recline)
      const knee = joint(hip, foot, v(k * 0.15, 0, -1), 0.426, 0.411)
      bone(leg.thigh, hip, knee)
      bone(leg.calf, knee, foot)
      leg.shoe.position.copy(foot)
      leg.shoe.rotation.y = -k * 0.135
      const shoulder = v(k * 0.187, -0.257, 0.115)
      const wrist = v(k * 0.244, -0.781 + crouch * 0.28, -0.061 - sin(phase) * stride * 0.155)
      wrist.lerp(v(k * 0.15, -0.536, -0.179), sitting).lerp(v(k * 0.105, -0.51, -0.062), recline)
      const on = k > 0 && contact
      const weight = on ? contact.weight : 0
      if (on) wrist.lerp(root.worldToLocal(contact.point.clone()), weight)
      const elbow = joint(shoulder, wrist, v(k * 0.45, -1, 0.64), 0.309, 0.267)
      bone(leg.upper, shoulder, elbow)
      bone(leg.fore, elbow, wrist)
      const palm = k > 0 && grip ? leg.closed : leg.open
      leg.open.visible = palm === leg.open
      if (leg.closed) leg.closed.visible = palm === leg.closed
      palm.position.copy(wrist)
      const dir = wrist.clone().sub(elbow).normalize()
      palm.quaternion.setFromUnitVectors(forward, dir)
      palm.rotateZ(k * (-0.95 + 0.87 * sitting) * (1 - weight) - weight * (grip ? 1.08 : 0.32))
    }
  }
  return {
    update,
    show(on) {
      root.visible = on
      shadow.visible = on
      if (!on) last = null
    },
  }
}
