import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const up = v(0, 1)
export function sculpt() {
  const parts = []
  function add(source, color, at, rotation) {
    const g = source.index ? source.toNonIndexed() : source
    g.deleteAttribute('uv')
    if (rotation)
      g.applyQuaternion(
        rotation.isQuaternion
          ? rotation
          : new T.Quaternion().setFromEuler(new T.Euler(...rotation)),
      )
    if (at) g.translate(...at)
    const c = Array.isArray(color)
      ? new T.Color(...color.map((n) => n / 255)).convertSRGBToLinear()
      : new T.Color(color)
    const n = g.attributes.position.count
    const rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(rgb, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(g)
  }
  function round(color, at, size, rotation) {
    add(new T.SphereGeometry(1, 14, 10).scale(...size), color, at, rotation)
  }
  function box(color, at, size, r = 0.002, rotation) {
    add(new RoundedBoxGeometry(...size, 2, r), color, at, rotation)
  }
  function link(c, a, b, start, end = start) {
    const d = v(...b).sub(v(...a))
    add(
      new T.CylinderGeometry(end, start, d.length(), 12),
      c,
      v(...a)
        .lerp(v(...b), 0.5)
        .toArray(),
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
    )
  }
  function mesh(material) {
    const result = new T.Mesh(mergeGeometries(parts), material)
    result.geometry.computeBoundingBox()
    return result
  }
  return { add, round, box, link, mesh }
}
export function blob() {
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 p; void main(){gl_FragColor=vec4(.04,.026,.02,.28*(1.-smoothstep(.0,1.,length(p))));}',
  })
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), m)
  plane.rotation.x = -Math.PI / 2
  return plane
}
