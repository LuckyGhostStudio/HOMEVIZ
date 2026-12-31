import * as T from 'three'
import { rooms } from '../places.js'
import { viewpoints } from '../oak/layout.js'

export const stops = [
  ...rooms.map(({ id, name }) => ({ name, ...viewpoints[id] })),
  { name: '沙发坐姿', yaw: 91, pitch: -8 },
  { name: '餐厅中央', yaw: 269, pitch: -16 },
]
export const hasBalcony = (id) => [2, 3, 13, 14].includes(id)
export const hasHD = (style, id) => style === 'minimal' && hasBalcony(id)

export function tour(renderer) {
  const scene = new T.Scene()
  const material = new T.ShaderMaterial({
    uniforms: { pano: { value: null } },
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader: `varying vec3 ray; uniform sampler2D pano;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(.5+atan(d.x,-d.z)*.159154943,.5+asin(d.y)*.318309886);
        gl_FragColor=texture2D(pano,uv);
      }`,
  })
  const sphere = new T.Mesh(new T.SphereGeometry(8, 80, 52), material)
  sphere.frustumCulled = false
  scene.add(sphere)
  const loader = new T.TextureLoader()
  let job = 0
  const release = () => {
    material.uniforms.pano.value?.dispose()
    material.uniforms.pano.value = null
  }
  return {
    scene,
    get ready() {
      return !!material.uniforms.pano.value
    },
    get large() {
      return renderer.capabilities.maxTextureSize >= 8192
    },
    async load(style, id, hd, alternate) {
      const stamp = ++job
      const key = style + '-' + id + (alternate ? '-alt' : hd ? '-hd' : '')
      const embedded = document.getElementById('pano-' + key)
      const file = embedded
        ? 'data:image/webp;base64,' + embedded.textContent
        : './tour/' + key + '.webp'
      const tex = await loader.loadAsync(file)
      if (stamp !== job) {
        tex.dispose()
        return false
      }
      tex.wrapS = T.RepeatWrapping
      tex.minFilter = T.LinearFilter
      tex.generateMipmaps = false
      release()
      material.uniforms.pano.value = tex
      return true
    },
    close() {
      job++
      release()
    },
  }
}
