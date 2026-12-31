import { hidden } from '../life/occlusion.js'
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
  mirror.camera.layers.enable(2)
  mirror.camera.layers.enable(1) // The head is visible only to mirrors.
  mirror.getRenderTarget().texture.type = T.UnsignedByteType
  mirror.rotation.y = (sign * Math.PI) / 2
  mirror.position.copy(center)
  mirror.position.x += sign * 0.003
  mirror.userData.sign = sign
  mirror.userData.room = roomAt(center.x, center.z).id
  mirror.renderOrder = 1
  return mirror
}

// The three mirrors are vertical and parallel to the YZ plane. Project
// through the actual edges of the glass from the reflected eye. An ordinary
// camera frustum would include objects well outside the frame of the mirror.
function aperture(mirror) {
  const eye = new T.Vector3(),
    frustum = new T.Frustum()
  const projection = new T.Matrix4(),
    view = new T.Matrix4()
  const { width, height } = mirror.geometry.parameters
  const side = mirror.userData.sign,
    center = mirror.position
  return {
    bounds: new T.Box3().setFromCenterAndSize(center, new T.Vector3(0.001, height, width)),
    prepare(camera) {
      const near = side * (camera.position.x - center.x)
      if (near <= 0) return false
      eye.copy(camera.position)
      eye.x = 2 * center.x - eye.x
      const x = side * (center.z - eye.z),
        y = center.y - eye.y
      projection.makePerspective(
        x - width / 2,
        x + width / 2,
        y + height / 2,
        y - height / 2,
        near,
        camera.far,
      )
      view.set(0, 0, side, -side * eye.z, 0, 1, 0, -eye.y, -side, 0, 0, side * eye.x, 0, 0, 0, 1)
      frustum.setFromProjectionMatrix(projection.multiply(view))
      return true
    },
    sees(box) {
      return frustum.intersectsBox(box) && !hidden(eye, box, center.x)
    },
  }
}

export function visibility(group, mirrors, detail) {
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  const apertures = mirrors.map(aperture)
  const worldBounds = new T.Box3()
  const batches = group.children.filter((child) => !child.isReflector)
  for (const mesh of batches) mesh.geometry.computeBoundingBox()
  return (camera, quality) => {
    if (!group.visible) return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const room = roomAt(camera.position.x, camera.position.z)?.id
    let reflection
    for (let i = 0; i < mirrors.length; i++) {
      const mirror = mirrors[i]
      mirror.visible =
        room === mirror.userData.room &&
        frustum.intersectsBox(apertures[i].bounds) &&
        apertures[i].prepare(camera)
      if (mirror.visible) {
        reflection = apertures[i]
        // Avoid repeated render target reallocations as automatic quality
        // adapts during movement. Reserve larger reflections for fine mode.
        const long = quality === 'fine' ? 1152 : 512
        const short = quality === 'fine' ? 768 : 512
        const landscape = camera.aspect >= 1
        mirror.getRenderTarget().setSize(landscape ? long : short, landscape ? short : long)
      }
    }
    for (const mesh of batches) {
      const box = mesh.userData.action
        ? worldBounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrix)
        : mesh.geometry.boundingBox
      mesh.visible =
        (frustum.intersectsBox(box) && !hidden(camera.position, box)) || !!reflection?.sees(box)
      if (mesh.visible && mesh.userData.levels) {
        const [near, far] = mesh.userData.levels
        const threshold = detail.value > 0.5 ? 3.7 : 1.5
        const hysteresis = mesh.geometry.index === far ? -0.28 : 0.28
        mesh.geometry.setIndex(
          box.distanceToPoint(camera.position) > (threshold + hysteresis) * camera.zoom
            ? far
            : near,
        )
      }
    }
  }
}
