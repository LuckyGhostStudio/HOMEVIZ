// Metres, same right-handed axes as the survey. The order of the vertices is
// shared by the offline light baker, Blender export and the WebGL renderer.
import * as T from 'three'
export const tau = 2 * Math.PI
export const { sin, cos, PI } = Math
export const v = (a) => new T.Vector3(...a)
export function studio() {
  const parts = []
  let group,
    matrix = new T.Matrix4(),
    seed = 40213
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let action = ''
  function part(id, build) {
    const parent = action
    action = id
    build()
    action = parent
  }
  // Tag existing detail geometry without changing the light atlas offsets.
  function item(name, kind, build) {
    const start = group.pieces.length
    build()
    const tag = { name, kind }
    for (let i = start; i < group.pieces.length; i++) group.pieces[i].item = tag
  }
  function section(name) {
    group = { name, pieces: [] }
    parts.push(group)
  }
  function at(x, y, z, rotation, fn) {
    const parent = matrix
    const local = new T.Matrix4().makeRotationFromEuler(
      new T.Euler(...(typeof rotation === 'number' ? [0, rotation, 0] : rotation)),
    )
    local.setPosition(x, y, z)
    matrix = parent.clone().multiply(local)
    fn()
    matrix = parent
  }
  function put(material, g, x = 0, y = 0, z = 0, rotation = [0, 0, 0]) {
    g.applyMatrix4(
      new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)).setPosition(x, y, z),
    )
    g.applyMatrix4(matrix)
    group.pieces.push({ material, g, action })
  }
  // Flat rectangles are sampled more densely than the hidden sides of solids.
  function panel(m, x, y, z, w, h, facing, density = 16) {
    const rotations = {
      'x+': [0, PI / 2, 0],
      'x-': [0, -PI / 2, 0],
      'y+': [-PI / 2, 0, 0],
      'y-': [PI / 2, 0, 0],
      'z+': [0, 0, 0],
      'z-': [0, PI, 0],
    }
    const plane = new T.PlaneGeometry(w, h, Math.ceil(w * density), Math.ceil(h * density))
    plane.userData.panel = true
    put(m, plane, x, y, z, rotations[facing])
  }
  // Subdivide only where needed, round the edges and optionally puff the upholstery.
  function box(m, x, y, z, w, h, d, r = 0, density = 2, rotation = [0, 0, 0], loft = 0) {
    const sizes = [w, h, d]
    const cuts = sizes.map((s) => Math.max(1, Math.ceil((s - 2 * r) * density)))
    const edge = r > 0 ? (r > 0.012 ? 2 : 1) : 0
    const g = new T.BoxGeometry(w, h, d, ...cuts.map((k) => k + edge * 2))
    if (edge) {
      const half = v(sizes).multiplyScalar(0.5)
      const inner = half.clone().addScalar(-r)
      const { position, normal } = g.attributes
      const p = new T.Vector3(),
        n = new T.Vector3(),
        c = new T.Vector3()
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i)
        for (let a = 0; a < 3; a++) {
          const l = half.getComponent(a),
            k = cuts[a]
          const j = Math.round((p.getComponent(a) / l + 1) * 0.5 * (k + edge * 2))
          p.setComponent(
            a,
            j < edge
              ? -l + (j * r) / edge
              : j > edge + k
                ? l - ((2 * edge + k - j) * r) / edge
                : (l - r) * ((2 * (j - edge)) / k - 1),
          )
        }
        c.set(
          Math.sign(p.x) * Math.min(inner.x, Math.abs(p.x)),
          Math.sign(p.y) * Math.min(inner.y, Math.abs(p.y)),
          Math.sign(p.z) * Math.min(inner.z, Math.abs(p.z)),
        )
        n.subVectors(p, c).normalize()
        p.copy(c).addScaledVector(n, r)
        normal.setXYZ(i, n.x, n.y, n.z)
        if (loft) {
          const a = 1 - (p.x / half.x) ** 2,
            b = 1 - (p.y / half.y) ** 2,
            f = 1 - (p.z / half.z) ** 2
          const t = loft * (0.89 + 0.11 * sin(47 * p.y + 8 * p.z + sin(p.x * 22)))
          const seam =
            0.0028 *
            (sin(p.z * 39 + sin(12 * p.y)) + 0.5 * sin(57 * p.y - 4 * p.z)) *
            Math.min(1, loft * 52)
          p.addScaledVector(n, seam * (1 - a * b * f))
          p.x += n.x * b * f * t
          p.y += n.y * a * f * t
          p.z += n.z * a * b * t
        }
        position.setXYZ(i, p.x, p.y, p.z)
      }
      if (loft) g.computeVertexNormals()
    }
    put(m, g, x, y, z, rotation)
  }
  function rod(m, a, b, r, R = r, k = 12, steps = 2) {
    const start = v(a),
      end = v(b),
      axis = end.clone().sub(start)
    const g = new T.CylinderGeometry(R, r, axis.length(), k, steps)
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
    )
    put(m, g, ...start.lerp(end, 0.5).toArray())
  }
  function tube(m, points, r, steps = 16, loop = false, sides = 7) {
    put(m, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v), loop), steps, r, sides, loop))
  }
  function turn(m, x, y, z, profile, k = 32) {
    put(
      m,
      new T.LatheGeometry(
        profile.map((a) => new T.Vector2(...a)),
        k,
      ),
      x,
      y,
      z,
    )
  }
  function oval(m, x, y, z, w, h, d, rotation = [0, 0, 0], k = 16) {
    put(m, new T.SphereGeometry(0.5, k, Math.max(6, k / 2)).scale(w, h, d), x, y, z, rotation)
  }
  function drape(m, cols, rows, fn) {
    const g = new T.PlaneGeometry(1, 1, cols, rows)
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++)
        g.attributes.position.setXYZ(i * (cols + 1) + j, ...fn(j / cols, i / rows))
    g.computeVertexNormals()
    put(m, g)
  }
  function drawer(x, y, z, sign, width, depth, h) {
    box('honey', x - (sign * depth) / 2, y, z, depth, 0.012, width)
    box('honey', x - sign * depth, y + h / 2, z, 0.012, h, width)
    for (const k of [-1, 1])
      box('honey', x - (sign * depth) / 2, y + h / 2, z + (k * width) / 2, depth, h, 0.013)
    box('mat', x - (sign * depth) / 2, y + 0.007, z, depth - 0.022, 0.002, width - 0.02)
  }
  return {
    item,
    drawer,
    part,
    parts,
    section,
    at,
    put,
    box,
    panel,
    rod,
    tube,
    turn,
    oval,
    drape,
    random,
  }
}
