import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { enclosure } from './balcony.js'

const vertexShader = `
  varying vec3 p, n;
  void main() {
    p = (modelMatrix*vec4(position,1.)).xyz;
    n = mat3(modelMatrix)*normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`

export function balconyWindows(brightness) {
  const parts = enclosure()
  const meshes = []
  function batch(parts, geometry, material) {
    for (const action of new Set(parts.map((p) => p.action))) {
      const mesh = new T.Mesh(
        mergeGeometries(parts.filter((p) => p.action === action).map(geometry)),
        material,
      )
      mesh.userData.action = action
      meshes.push(mesh)
    }
  }
  const frame = { frame: 0.19, sash: 0.235, seal: 0.07 }
  for (const [name, intensity] of Object.entries(frame)) {
    const profile = new T.ShaderMaterial({
      uniforms: { brightness, intensity: { value: intensity } },
      vertexShader,
      fragmentShader: `
        varying vec3 p, n;
        uniform float brightness, intensity;
        void main() {
          vec3 eye = normalize(cameraPosition - p);
          float rim = pow(1.-abs(dot(n, eye)), 3.);
          float light = (.93 + .36*n.y - .13*n.x + .17*abs(n.x));
          float end = min(min(8.9-p.x, p.x-.1), min(p.y-.095, 2.315-p.y));
          light *= .64+.36*smoothstep(0.,.14,end);
          vec3 finish = vec3(.96,1.,1.035)*intensity*brightness*light;
          gl_FragColor = vec4(finish+rim*intensity*.83,1.);
        }`,
    })
    batch(
      parts.filter((p) => p.mat === name),
      ({ bounds: [x, y, z, X, Y, Z] }) =>
        new T.BoxGeometry(X - x, Y - y, Z - z).translate((x + X) / 2, (y + Y) / 2, (z + Z) / 2),
      profile,
    )
  }
  // Capture after an action settles, from just inside the guard. Reproject
  // the reflected sight line onto the opposite wall instead of rendering
  // a second view of the flat on every frame while the camera is moving.
  const camera = new T.PerspectiveCamera(80, 2.8, 0.025, 100)
  camera.position.set(4.5, 1.38, 9.56)
  const halfHeight = (camera.position.z - 7.5) * Math.tan((camera.fov * Math.PI) / 360)
  const room = { value: null }
  const pane = ({ bounds: [x, y, z, X, Y] }) =>
    new T.PlaneGeometry(X - x, Y - y).rotateY(Math.PI).translate((x + X) / 2, (y + Y) / 2, z)
  const glass = new T.ShaderMaterial({
    uniforms: {
      room,
      brightness,
      center: { value: camera.position },
      size: { value: new T.Vector2(2 * halfHeight * camera.aspect, 2 * halfHeight) },
    },
    vertexShader,
    transparent: true,
    depthWrite: false,
    fragmentShader: `
      varying vec3 p, n;
      uniform sampler2D room;
      uniform float brightness;
      uniform vec3 center;
      uniform vec2 size;
      void main() {
        vec3 eye = normalize(cameraPosition-p);
        vec3 r = reflect(-eye,n);
        vec2 wall = p.xy + r.xy*(p.z-7.5)/max(.02,-r.z);
        vec2 uv = (wall-center.xy)/size + .5;
        vec2 edge = abs(2.*uv-1.);
        float fade = smoothstep(.92,1.16,max(edge.x,edge.y));
        float grazing = pow(1.-abs(eye.z),4.);
        vec3 neutral = vec3(.64,.73,.77)+.13*r.y;
        vec3 reflected = mix(texture2D(room,uv).rgb*brightness,neutral,fade);
        vec3 tint = mix(reflected,vec3(.49,.68,.74),.27);
        gl_FragColor = vec4(tint, .155+.38*grazing);
      }`,
  })
  batch(
    parts.filter((p) => p.mat === 'glass'),
    pane,
    glass,
  )
  // Cap the exposed kerb and return the jambs over the old anchor pockets
  // only for the frameless-guard study. Keep the original concrete below.
  const trim = new T.Mesh(
    mergeGeometries([
      new T.BoxGeometry(8.8, 0.028, 0.159).translate(4.5, 0.109, 9.59),
      ...[0.12, 8.88].map((x) => new T.BoxGeometry(0.04, 2.19, 0.152).translate(x, 1.218, 9.593)),
    ]),
    new T.ShaderMaterial({
      uniforms: { brightness },
      vertexShader,
      fragmentShader: `
      varying vec3 p, n;
      uniform float brightness;
      void main(){
        float light = (.75+.2*n.y+.04*n.x)*(.86+.14*smoothstep(.0,.08,9.67-p.z));
        gl_FragColor = vec4(vec3(.83,.818,.796)*light*brightness,1.);
      }`,
    }),
  )
  const probes = new Map()
  return {
    meshes,
    trim,
    prepare(renderer, scene, interior, skybox, force = false) {
      if (!probes.has(interior) || force) {
        const target = probes.get(interior) ?? new T.WebGLRenderTarget(896, 320)
        const previous = renderer.getRenderTarget()
        const level = brightness.value
        brightness.value = 1
        skybox.position.copy(camera.position)
        interior.userData.prepare(camera)
        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        renderer.setRenderTarget(previous)
        brightness.value = level
        probes.set(interior, target)
      }
      room.value = probes.get(interior).texture
    },
  }
}
