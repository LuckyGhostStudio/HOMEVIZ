import { tour } from './life/tour.js'
import cityUrl from './assets/city.webp'
import { isBalconyRail } from './balcony.js'
import { balconyWindows } from './glazing.js'
import { boxes, pipes, wraps } from './house.js'
import { loadInteriors } from './oak/render.js'
import { filmMesh } from './guard.js'
import { createResolutionController } from './resolution.js'
import * as T from 'three'
import { panorama } from './compare.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { faces, width, height, baked } from './atlas.js'
import filmVertex from './film.vert?raw'
import filmFragment from './film.frag?raw'
import light from './assets/daylight.webp'
import aggregate from './assets/grey_plaster_02.webp'
import form from './assets/concrete_wall_008.webp'
import cement from './assets/scuffed_cement.webp'
import plaster from './assets/concrete_layers_02.webp'
import outside from './assets/sky.webp'
import vertexShader from './surface.vert?raw'
import fragmentShader from './surface.frag?raw'
import skyShader from './sky.frag?raw'

const types = [
  ...baked,
  'frame',
  'metal',
  'pvc',
  'utility',
  'rail',
  'frost',
  'glass',
  'outside',
  'bolt',
  'trim',
  'gasket',
  'valve',
]
function buildShell(glazing, guard = false) {
  const points = [],
    normals = [],
    uv = [],
    kinds = [],
    beams = [],
    indices = []
  for (const f of faces) {
    if ((f.mat === 'glass') !== glazing || isBalconyRail(f) !== guard) continue
    const { axis, u, v, bounds, sign } = f
    if (hiddenEnd(f)) continue
    const offset = points.length / 3
    for (const corner of [0, 1, 3, 2]) {
      const right = corner & 1,
        up = corner >> 1
      const p = [0, 0, 0],
        n = [0, 0, 0]
      p[axis] = bounds[axis + (sign > 0 ? 3 : 0)]
      p[u] = bounds[u + 3 * right]
      p[v] = bounds[v + 3 * up]
      n[axis] = sign
      points.push(...p)
      normals.push(...n)
      uv.push((f.x + f.w * right) / width, 1 - (f.y + f.h * up) / height)
      kinds.push(types.indexOf(f.mat))
      beams.push(bounds[1] > 1.99 && (f.mat === 'cast' || f.mat === 'wall') ? 1 : 0)
    }
    const tris = sign > 0 ? [0, 1, 2, 2, 3, 0] : [2, 1, 0, 0, 3, 2]
    indices.push(...tris.map((i) => offset + i))
  }
  const g = new T.BufferGeometry()
  for (const [name, values, size] of [
    ['position', points, 3],
    ['normal', normals, 3],
    ['uv', uv, 2],
    ['kind', kinds, 1],
    ['beam', beams, 1],
  ]) {
    g.setAttribute(name, new T.Float32BufferAttribute(values, size))
  }
  g.setIndex(indices)
  return g
}
function protectionFilm(brightness) {
  const parts = wraps.map((strip) => {
    const { points, uv, triangles } = filmMesh(strip)
    const roll = []
    const kind = strip.style === 'cap' ? 2 : strip.style === 'post' ? 1 : 0
    for (let i = 0; i < uv.length; i += 2) roll.push(strip.seed, kind)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('roll', new T.Float32BufferAttribute(roll, 2))
    g.setIndex(triangles)
    return g
  })
  const material = new T.ShaderMaterial({
    uniforms: { brightness },
    vertexShader: filmVertex,
    fragmentShader: filmFragment,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: true,
    forceSinglePass: true,
  })
  return new T.Mesh(mergeGeometries(parts), material)
}
function plumbing() {
  const parts = []
  for (const p of pipes) {
    const cylinder = (r, y, Y) => {
      const g = new T.CylinderGeometry(r, r, Y - y, 24).translate(p.x, (y + Y) * 0.5, p.z)
      g.setAttribute(
        'kind',
        new T.Float32BufferAttribute(
          Array(g.attributes.position.count).fill(types.indexOf(p.mat)),
          1,
        ),
      )
      g.setAttribute('beam', new T.BufferAttribute(new Uint8Array(g.attributes.position.count), 1))
      parts.push(g)
    }
    cylinder(p.r, p.base, p.top)
    if (p.top - p.base > 1)
      for (const y of [p.base + 0.08, 1.68, p.top - 0.18]) {
        cylinder(p.r + 0.008, y, y + 0.046)
      }
  }
  return mergeGeometries(parts)
}
export async function createView(canvas, invalidate = () => {}) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(67, 1, 0.025, 100)
  camera.layers.enable(2) // Keep the visitor out of the cached glass reflection.
  const loader = new T.TextureLoader()
  const [atlas, grit, formwork, dust, skim, city] = await Promise.all(
    [light, aggregate, form, cement, plaster, cityUrl].map((url) => loader.loadAsync(url)),
  )
  for (const t of [grit, formwork, dust, skim]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  }
  atlas.minFilter = T.LinearFilter
  atlas.generateMipmaps = false
  city.wrapS = T.RepeatWrapping
  const uniforms = {
    fridgeLight: 0,
    city,
    warmth: 0.5,
    daylight: 1,
    sunset: 0,
    computer: 0,
    hob: 0,
    detail: 1,
    minimal: false,
    circuits: Array.from({ length: 13 }, () => new T.Vector2(1, 1)),
    accent: new T.Vector4(0, 1, 1, 1),
    seats: new T.Vector4(),
    chairDrift: new T.Vector4(),
    tableMove: 0,
    atlas,
    grit,
    formwork,
    dust,
    skim,
    sky: city,
    brightness: 1,
    finished: false,
  }
  for (const name in uniforms) uniforms[name] = { value: uniforms[name] }
  const opaque = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
  const glass = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  const shell = new T.Mesh(buildShell(false), opaque)
  scene.add(shell, new T.Mesh(plumbing(), opaque), new T.Mesh(buildShell(true), glass))
  const rail = new T.Mesh(buildShell(false, true), opaque)
  const film = protectionFilm(uniforms.brightness)
  const getInterior = await loadInteriors(loader, uniforms)
  let interior = null
  scene.add(film)
  const targets = [shell, scene.children[1]]
  const balcony = balconyWindows(uniforms.brightness)
  let bareSky
  function furnish(scheme, mode = 'open') {
    // The unrenovated study has a different backdrop. Defer that large
    // texture until needed and keep the city fallback while it downloads.
    if (!scheme && !bareSky) {
      bareSky = loader.load(
        outside,
        (map) => {
          map.wrapS = map.wrapT = T.RepeatWrapping
          map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
          uniforms.sky.value = map
          invalidate()
        },
        undefined,
        () => {
          bareSky = null
        },
      )
    }
    scene.remove(rail, balcony.trim, ...balcony.meshes)
    if (interior) scene.remove(interior)
    uniforms.finished.value = !!scheme
    uniforms.minimal.value = scheme === 'minimal'
    film.visible = !scheme
    targets.length = 2
    if (!scheme || mode !== 'clear') {
      scene.add(rail)
      targets.push(rail)
    } else {
      scene.add(balcony.trim)
      targets.push(balcony.trim)
    }
    interior = scheme ? getInterior(scheme) : null
    if (interior) {
      scene.add(interior)
      targets.push(...interior.children.filter((mesh) => !mesh.isReflector))
      if (mode !== 'open') {
        scene.add(...balcony.meshes)
        targets.push(...balcony.meshes)
      }
    }
  }
  const skybox = new T.Mesh(
    new T.SphereGeometry(65, 40, 24),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      fragmentShader: skyShader,
      vertexShader:
        'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    }),
  )
  scene.add(skybox)
  function reflect() {
    if (!interior || !scene.children.includes(balcony.meshes[0])) return
    scene.remove(...balcony.meshes)
    balcony.prepare(renderer, scene, interior, skybox, true)
    scene.add(...balcony.meshes)
  }
  const picker = new T.Raycaster()
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect()
    picker.setFromCamera(
      {
        x: ((clientX - rect.left) / rect.width) * 2 - 1,
        y: 1 - ((clientY - rect.top) / rect.height) * 2,
      },
      camera,
    )
    return picker.intersectObjects(targets, false)[0]
  }
  const resolution = createResolutionController()
  const photos = tour(renderer)
  let fullRatio,
    minimumRatio,
    quality = 'auto'
  function qualityMode(q) {
    quality = q
    uniforms.detail.value = q === 'lite' ? 0 : 1
    resize()
  }
  function adapt(now, moving) {
    const ratio = Math.max(minimumRatio, fullRatio * resolution(now, moving))
    uniforms.detail.value =
      quality === 'lite' || (quality === 'auto' && ratio < fullRatio * 0.72) ? 0 : 1
    if (Math.abs(renderer.getPixelRatio() - ratio) < 0.001) return false
    renderer.setPixelRatio(ratio)
    return true
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    fullRatio = Math.min(
      window.devicePixelRatio,
      quality === 'lite' ? 1.1 : quality === 'fine' ? 2.25 : 1.65,
      Math.sqrt((quality === 'lite' ? 1120000 : quality === 'fine' ? 4500000 : 2800000) / (w * h)),
    )
    minimumRatio = Math.min(fullRatio, Math.sqrt((quality === 'fine' ? 540000 : 265000) / (w * h)))
    renderer.setPixelRatio(fullRatio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = Math.max(58, Math.min(82, (2 * Math.atan(1.18 / camera.aspect) * 180) / Math.PI))
    camera.updateProjectionMatrix()
  }
  const reference = panorama()
  function draw(pos, eye, brightness, split = 0, zoom = 1, beforeRender) {
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    uniforms.brightness.value = brightness
    camera.rotation.set(pos.pitch, -pos.heading, 0, 'YXZ')
    camera.position.set(pos.x, pos.level + eye, pos.z)
    if (photos.ready) {
      renderer.render(photos.scene, camera)
      return
    }
    camera.updateMatrixWorld()
    beforeRender?.()
    skybox.position.copy(camera.position)
    interior?.userData.prepare(camera, quality)
    renderer.render(scene, camera)
    if (split > 0) {
      renderer.setScissorTest(true)
      renderer.setScissor(0, 0, canvas.clientWidth * split, canvas.clientHeight)
      renderer.render(reference.scene, camera)
      renderer.setScissorTest(false)
    }
  }
  resize()
  return {
    get inventory() {
      return interior?.userData.inventory
    },
    photos,
    reflect,
    qualityMode,
    uniforms,
    furnish,
    targets,
    draw,
    resize,
    adapt,
    pick,
    camera,
    scene,
    reference,
  }
}

// Omit caps fully covered by a neighbouring opaque box, e.g. at lintels.
// Otherwise coincident end faces can flicker when viewed at grazing angles.
function hiddenEnd({ bounds: p, axis: k, u, v, id, sign }) {
  const edge = p[k + (sign > 0 ? 3 : 0)] + sign * 0.0001
  return boxes.some(
    ({ bounds: q, mat }, j) =>
      j !== id &&
      mat !== 'glass' &&
      q[k] <= edge &&
      q[k + 3] >= edge &&
      q[u] <= p[u] + 0.0001 &&
      q[u + 3] >= p[u + 3] - 0.0001 &&
      q[v] <= p[v] + 0.0001 &&
      q[v + 3] >= p[v + 3] - 0.0001,
  )
}
