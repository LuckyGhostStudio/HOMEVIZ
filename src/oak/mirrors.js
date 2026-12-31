import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { roomAt } from '../places.js'

// Reflect the room at close range. A silver finish remains visible from the
// next room. Only the local mirror is active, including during reflection draws.
export function mirrorFor(panel) {
  panel.computeBoundingBox()
  const sign = panel.attributes.normal.getX(0)
  const center = panel.boundingBox.getCenter(new T.Vector3())
  const size = panel.boundingBox.getSize(new T.Vector3())
  const mirror = new Reflector(new T.PlaneGeometry(size.z, size.y), {
    textureWidth: 512,
    textureHeight: 512,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      ...Reflector.ReflectorShader,
      fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      void main(){
        vec3 reflected=texture2DProj(tDiffuse,vUv).rgb;
        gl_FragColor=vec4(reflected*vec3(.9,.927,.942)+.042,1.);
      }`,
    },
  })
  mirror.getRenderTarget().texture.type = T.UnsignedByteType
  mirror.rotation.y = (sign * Math.PI) / 2
  mirror.position.copy(center)
  mirror.position.x += sign * 0.003
  mirror.userData.room = roomAt(center.x, center.z).id
  mirror.renderOrder = 1
  return mirror
}

export function visibility(group, mirrors) {
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  const batches = group.children.filter((child) => !child.isReflector)
  for (const mesh of batches) mesh.geometry.computeBoundingBox()
  return (camera) => {
    if (!group.visible) return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const room = roomAt(camera.position.x, camera.position.z)?.id
    let reflecting = false
    for (const mirror of mirrors) {
      mirror.visible = room === mirror.userData.room && frustum.intersectsObject(mirror)
      reflecting ||= mirror.visible
    }
    for (const mesh of batches) {
      mesh.visible = reflecting || frustum.intersectsBox(mesh.geometry.boundingBox)
    }
  }
}
