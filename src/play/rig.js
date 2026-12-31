// Convert the Rocketbox bind pose into metre-scale, camera-local coordinates.
// Bones stay hierarchical, but their rest rotations become identity. IK can
// then specify directions in the same frame for both sides of the body.
import { Group, Matrix4, Quaternion, Vector3, MathUtils } from 'three'

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const q = () => new Quaternion()
const up = v(0, 1, 0)
const ahead = v(0, 0, -1)
const { clamp } = MathUtils
const { sin, cos, PI } = Math
const roundCurl = [0, 0.43, 0.44, 0.28, 0.025]

function matchRoomColor(shader) {
  // HOMEVIZ's room shaders and mirror compositor both work in display
  // colours. Default Three materials would write linear RGB into the mirror.
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <colorspace_fragment>',
    'gl_FragColor = sRGBTransferOETF(gl_FragColor);',
  )
}

function basis(dir, thumb) {
  const x = dir.clone().normalize()
  const z = v().crossVectors(x, thumb)
  if (z.lengthSq() < 1e-6) z.crossVectors(x, Math.abs(x.y) < 0.9 ? up : ahead)
  z.normalize()
  return q().setFromRotationMatrix(new Matrix4().makeBasis(x, v().crossVectors(z, x), z))
}

function normalize(model) {
  model.rotation.y = PI
  model.updateMatrixWorld(true)
  const meshes = []
  model.traverse((o) => {
    if (o.isSkinnedMesh) meshes.push(o)
  })
  const root = new Group()
  root.name = 'Visitor'
  const bones = meshes[0].skeleton.bones
  const names = new Map(
    bones.map((b) => [
      b.name
        .replace(/^Bip01/, '')
        .replaceAll('_', '')
        .replaceAll(' ', ''),
      b,
    ]),
  )
  const bone = (name) => names.get(name)
  const world = new Map(bones.map((b) => [b, b.getWorldPosition(v())]))
  const at = (name) => world.get(bone(name))
  const parents = new Map(bones.map((b) => [b, b.parent.isBone ? b.parent : null]))
  for (const mesh of meshes) {
    // GLB vertex data is already in metres. The centimetre correction on the
    // armature belongs to its joints and is cancelled by the inverse binds.
    mesh.geometry.rotateY(PI)
    mesh.position.set(0, 0, 0)
    mesh.quaternion.identity()
    mesh.scale.setScalar(1)
    mesh.frustumCulled = false
    const material = mesh.material
    material.onBeforeCompile = matchRoomColor
    const body = material.name === 'body'
    mesh.layers.set(body ? 2 : 1)
    if (material.normalMap) material.normalScale.set(body ? 0.58 : 0.52, body ? -0.58 : -0.52)
    material.roughness = body ? 0.8 : 0.67
    if (material.map) material.map.anisotropy = 4
    if (material.name === 'opacity') {
      material.transparent = false
      material.alphaTest = 0.36
    }
    root.add(mesh)
  }
  for (const b of bones) {
    const parent = parents.get(b)
    b.position.copy(world.get(b))
    if (parent) b.position.sub(world.get(parent))
    b.quaternion.identity()
    b.scale.setScalar(1)
    ;(parent ?? root).add(b)
  }
  root.updateMatrixWorld(true)
  for (const skeleton of new Set(meshes.map((m) => m.skeleton))) skeleton.calculateInverses()
  for (const mesh of meshes) mesh.bind(mesh.skeleton, new Matrix4())
  return { root, bone, at }
}

// Two-link inverse kinematics. Move the end back inside its reach rather
// than stretching the elbow/wrist through the held object.
export function joint(start, end, pole, a, b) {
  const d = end.clone().sub(start)
  const dist = clamp(d.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001)
  if (d.lengthSq() < 1e-10) d.set(0, -1, 0)
  d.normalize()
  end.copy(start).addScaledVector(d, dist)
  const axis = pole.clone().addScaledVector(d, -pole.dot(d))
  if (axis.lengthSq() < 1e-8) axis.crossVectors(d, Math.abs(d.y) < 0.9 ? up : ahead)
  const along = (a * a + dist * dist - b * b) / (2 * dist)
  return start
    .clone()
    .addScaledVector(d, along)
    .addScaledVector(axis.normalize(), Math.sqrt(Math.max(0, a * a - along * along)))
}

export function rig(model) {
  const { root, bone, at } = normalize(model)
  const pelvis = bone('Pelvis'),
    head = bone('Head')
  const eye = at('REye').y
  const standing = at('Pelvis').y - eye
  const local = (name) => at(name).clone().sub(at('Pelvis'))
  function side(k) {
    const s = k > 0 ? 'R' : 'L'
    const offset = (a, b) =>
      at(s + b)
        .clone()
        .sub(at(s + a))
    const hip = local(s + 'Thigh'),
      shoulder = local(s + 'UpperArm')
    const thigh = offset('Thigh', 'Calf'),
      shin = offset('Calf', 'Foot')
    const humerus = offset('UpperArm', 'Forearm'),
      radius = offset('Forearm', 'Hand')
    const fingers = offset('Hand', 'Finger2')
    const across = offset('Finger4', 'Finger1')
    const palmInverse = basis(fingers, across).invert()
    const forearmInverse = basis(radius, across).invert()
    const joints = Array.from({ length: 5 }, (_, n) =>
      ['', '1', '2'].map((tag) => bone(s + 'Finger' + n + tag)),
    )
    const curlAxis = across.clone().normalize().multiplyScalar(k)
    const twistAxis = fingers.clone().normalize().multiplyScalar(k)
    const legA = bone(s + 'Thigh'),
      legB = bone(s + 'Calf'),
      foot = bone(s + 'Foot')
    const armA = bone(s + 'UpperArm'),
      armB = bone(s + 'Forearm'),
      hand = bone(s + 'Hand')
    const collar = bone(s + 'Clavicle'),
      bindCollar = collar.position.clone()
    const armLength = humerus.length(),
      foreLength = radius.length()
    const a = thigh.length(),
      b = shin.length()
    thigh.normalize()
    shin.normalize()
    humerus.normalize()

    function legs(height, stride, lift, sit, lie, crouch, air) {
      const start = hip.clone().add(pelvis.position)
      const ankle = v(
        k * (0.123 + crouch * 0.09),
        -height + at(s + 'Foot').y + lift + (air ? 0.099 : 0),
        0.132 + stride * 0.257 + crouch * 0.24,
      )
      ankle.lerp(v(k * 0.138, -height + 0.106, -0.28), sit)
      ankle.lerp(v(k * 0.14, -1.54, 0.16), lie)
      const knee = joint(start, ankle, v(0.13 * k, 0.18, -1), a, b)
      const upper = q().setFromUnitVectors(thigh, knee.clone().sub(start).normalize())
      const lower = q().setFromUnitVectors(shin, ankle.clone().sub(knee).normalize())
      legA.quaternion.copy(upper)
      legB.quaternion.copy(upper).invert().multiply(lower)
      foot.quaternion
        .copy(lower)
        .invert()
        .multiply(q().setFromAxisAngle(v(1, 0, 0), (-0.34 * lift) / 0.078 - 0.14 * air))
    }

    function arms(stride, sit, lie, crouch, contact, relative) {
      const start = shoulder.clone().add(pelvis.position)
      const wrist = v(k * 0.282, -0.776 + crouch * 0.285, -0.015 - stride * 0.165)
      wrist.lerp(v(k * 0.16, -0.59, -0.158), sit).lerp(v(k * 0.2, -0.61, -0.014), lie)
      const mix = k > 0 && contact ? contact.weight : 0
      const out = v(0.038 * k, -1, -0.21)
        .lerp(v(-k * 0.56, -0.25, -1), sit)
        .normalize()
      const thumb = v(0, 0.2, -1)
        .lerp(v(0, 1, 0), sit)
        .normalize()
      const grasp = mix && contact.grasp
      if (mix) {
        wrist.lerp(root.worldToLocal(contact.point.clone()), mix)
        if (grasp) {
          out.lerp(contact.direction.clone().applyQuaternion(relative), mix)
          thumb.lerp(contact.thumb.clone().applyQuaternion(relative), mix)
        } else {
          out.lerp(wrist.clone().sub(start).normalize(), mix)
          thumb.lerp(up, mix)
        }
      }
      // At extreme zoom/pitch, keep the prop in the hand. Shorten the
      // collision-checked camera ray, never move the item beyond its sweep.
      const slide = 0.08
      const limit = armLength + foreLength + slide - 0.001
      if (grasp && mix === 1 && wrist.distanceTo(start) > limit) {
        const ray = root.worldToLocal(contact.center.clone())
        const base = wrist.clone().sub(start).sub(ray)
        const along = base.dot(ray.normalize())
        const depth =
          Math.sqrt(Math.max(0, along * along + limit * limit - base.lengthSq())) - along
        const adjusted = ray.multiplyScalar(Math.max(0, depth))
        wrist.copy(start).add(base).add(adjusted)
        contact.center.copy(root.localToWorld(adjusted))
        contact.point.copy(root.localToWorld(wrist.clone()))
      }
      // Let the shoulder follow a reaching hand before the elbow straightens.
      const reach = wrist.clone().sub(start)
      reach.setLength(mix * clamp(reach.length() - armLength - foreLength + 0.035, 0, slide))
      collar.position.copy(bindCollar).add(reach)
      start.add(reach)
      const elbow = joint(start, wrist, v(k * 0.57, -0.6, 0.92), armLength, foreLength)
      const upper = q().setFromUnitVectors(humerus, elbow.clone().sub(start).normalize())
      const lower = basis(wrist.clone().sub(elbow), thumb).multiply(forearmInverse)
      const palm = basis(out, thumb).multiply(palmInverse)
      armA.quaternion.copy(upper)
      armB.quaternion.copy(upper).invert().multiply(lower)
      hand.quaternion.copy(lower).invert().multiply(palm)
      for (let i = 0; i < 5; i++) {
        const [base, mid, tip] = joints[i]
        if (i === 0) {
          base.quaternion.setFromAxisAngle(twistAxis, grasp ? -0.49 * mix : -0.04)
          if (grasp && !contact.flat)
            base.quaternion.premultiply(q().setFromAxisAngle(curlAxis, 0.94 * mix))
          mid.quaternion.setFromAxisAngle(curlAxis, grasp ? 0.22 * mix : 0.06)
          tip.quaternion.setFromAxisAngle(curlAxis, grasp ? 0.18 * mix : 0.035)
        } else {
          const hold = grasp ? mix : 0
          const relax = (0.065 + 0.04 * i) * (1 - mix)
          const curvature = grasp ? contact.curl * hold : 0
          base.quaternion.setFromAxisAngle(
            curlAxis,
            relax + curvature * (contact?.flat ? 0.38 + 0.032 * i : roundCurl[i]),
          )
          mid.quaternion.setFromAxisAngle(curlAxis, relax * 1.12 + curvature * 0.63)
          tip.quaternion.setFromAxisAngle(curlAxis, relax * 0.45 + curvature * 0.35)
        }
      }
    }
    return { k, legs, arms }
  }
  const limbs = [side(-1), side(1)]
  let phase = 0,
    last,
    amplitude = 0
  function update(camera, pose, dt, contact, ground, air) {
    const { heading, pitch, blend, recline: lie } = pose
    const yaw = blend ? (pose.bodyHeading ?? heading) : heading
    const p = camera.position
    const h = clamp(p.y - (air ? (pose.level ?? ground) : ground), 0.9, 1.95)
    const scale = MathUtils.lerp(clamp((pose.eye ?? 1.6) / eye, 0.94, 1.16), 1.6 / eye, blend)
    const height = h / scale
    const step = last ? Math.hypot(p.x - last.x, p.z - last.z) : 0
    if (step > 0.4 || step < 1e-5) amplitude = 0
    else if (!air) {
      phase += (step * PI) / 0.705
      amplitude = MathUtils.damp(amplitude, Math.min(1, step / Math.max(dt, 0.0001) / 1.85), 20, dt)
    }
    last = p.clone()
    const sit = blend - lie
    const crouch = Math.max(0, eye - height) * (1 - blend)
    root.position.copy(p)
    root.rotation.set(lie * 1.44, -yaw, 0, 'YXZ')
    root.scale.setScalar(scale)
    pelvis.position.set(
      0.018 * sin(phase) * amplitude * (1 - blend),
      standing + 0.036 * blend,
      0.177 + 0.15 * crouch,
    )
    const look = clamp(Math.atan2(sin(yaw - heading), cos(yaw - heading)), -1.38, 1.38)
    const tilt = clamp(pitch - 1.44 * lie, -0.75, 0.65)
    head.rotation.set(tilt, look, 0, 'YXZ')
    const inverse = root.quaternion.clone().invert()
    for (const leg of limbs) {
      const swing = leg.k * amplitude * (1 - blend)
      const stride = sin(phase) * swing
      leg.legs(
        height,
        stride,
        Math.max(0, cos(phase) * swing) * 0.078,
        sit,
        lie,
        crouch,
        Number(air),
      )
      leg.arms(stride, sit, lie, crouch, contact, inverse)
    }
  }
  return {
    root,
    update,
    reset() {
      last = null
    },
  }
}
