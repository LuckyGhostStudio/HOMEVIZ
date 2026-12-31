import { farIndex } from '../life/lod.js'
import { mirrorFor, visibility } from './mirrors.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { interior } from './index.js'
import minimalLight from '../assets/minimal-light.webp'
import { minimalPalette } from '../minimal/palette.js'
import { swatch, finishes as oakPalette } from './materials.js'
import oakNight from '../assets/oak-night.webp'
import minimalNight from '../assets/minimal-night.webp'
import oakLight from '../assets/oak-light.webp'
import wood from '../assets/white_oak_veneer.webp'
import linen from '../assets/rough_linen.webp'
import floor from '../assets/laminate_floor_02.webp'
import lighting from '../life/light.glsl?raw'
import fragmentShader from './finish.frag?raw'

export async function loadInteriors(loader, shared) {
  const [oakSamples, minimalSamples, oakMap, woven, boards, oakDark, minimalDark] =
    await Promise.all(
      [oakLight, minimalLight, wood, linen, floor, oakNight, minimalNight].map((url) =>
        loader.loadAsync(url),
      ),
    )
  for (const map of [oakMap, woven, boards]) {
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 2
  }
  // Geometry is built on the first visit to each scheme. Repeated switches
  // reuse the finished meshes, textures and active mirror targets.
  const cache = new Map()
  return (scheme) => {
    if (!cache.has(scheme)) {
      const minimal = scheme === 'minimal'
      cache.set(
        scheme,
        createInterior(
          scheme,
          shared,
          minimal ? minimalSamples : oakSamples,
          minimal ? minimalDark : oakDark,
          minimal ? minimalPalette : oakPalette,
          oakMap,
          woven,
          boards,
        ),
      )
    }
    return cache.get(scheme)
  }
}
function createInterior(scheme, shared, radiance, night, finishes, oakMap, woven, boards) {
  // Dense samples on a flat wall or floor need only two triangles at runtime.
  // Copy their irradiance grids into one bilinear atlas. Keep per-vertex light
  // only on rounded geometry, so mobile GPUs do not have to rasterize a dense grid.
  const decoder = document.createElement('canvas')
  decoder.width = radiance.image.width
  decoder.height = radiance.image.height
  const context = decoder.getContext('2d', { willReadFrequently: true })
  context.drawImage(radiance.image, 0, 0)
  const samples = context.getImageData(0, 0, decoder.width, decoder.height).data
  context.drawImage(night.image, 0, 0)
  const dark = context.getImageData(0, 0, decoder.width, decoder.height).data
  night.dispose()
  radiance.dispose()
  const width = 1024,
    height = 1024
  const pixels = new Uint8Array(width * height * 8)
  const baked = new T.DataTexture(pixels, width, height * 2)
  baked.minFilter = baked.magFilter = T.LinearFilter
  baked.needsUpdate = true
  let x = 0,
    y = 0,
    row = 0
  function flat(g) {
    const { widthSegments: u, heightSegments: v } = g.parameters
    if (x + u + 1 > width) {
      y += row
      x = 0
      row = 0
    }
    if (y + v + 1 > height) throw Error('Interior atlas is full')
    const quad = new T.PlaneGeometry()
    const uv = new Float32Array(12)
    for (let i = 0; i < 4; i++) {
      const a = (i & 1) * u,
        b = (i >> 1) * v,
        source = b * (u + 1) + a
      for (const attr of ['position', 'normal'])
        quad.attributes[attr].copyAt(i, g.attributes[attr], source)
      uv.set([(x + a + 0.5) / width, (y + b + 0.5) / (height * 2), -1], 3 * i)
    }
    for (let j = 0; j <= v; j++) {
      const start = 4 * (offset + j * (u + 1))
      pixels.set(dark.subarray(start, start + 4 * (u + 1)), 4 * ((height + y + j) * width + x))
      pixels.set(samples.subarray(start, start + 4 * (u + 1)), 4 * ((y + j) * width + x))
    }
    row = Math.max(row, v + 1)
    x += u + 1
    quad.setAttribute('sampleData', new T.BufferAttribute(uv, 3))
    return quad
  }
  const material = new T.ShaderMaterial({
    uniforms: {
      ...shared,
      baked: { value: baked },
      oakMap: { value: oakMap },
      woven: { value: woven },
      boards: { value: boards },
    },
    side: T.DoubleSide,
    vertexShader: `

    attribute vec3 dim;
    attribute vec4 finish;
    attribute vec3 sampleData;
    varying vec3 p,n,lit,nightLit;
    varying vec4 paint;
    void main(){
      lit=sampleData;nightLit=dim;
      n=mat3(modelMatrix)*normal; p=(modelMatrix*vec4(position,1.)).xyz; paint=finish;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: lighting + fragmentShader,
  })
  let offset = 0
  const group = new T.Group()
  const mirrors = []
  const loose = new Map(),
    solids = []
  group.userData.inventory = { loose, solids }
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec3 axis,world;
      void main(){axis=normal;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 axis,world;
      void main(){
        vec3 eye=normalize(cameraPosition-world);
        float fresnel=pow(1.-abs(dot(eye,axis)),3.);
        gl_FragColor=vec4(vec3(.606,.815,.843)+.145*eye.y,.113+.44*fresnel);
      }`,
  })
  // Draw the finishes first so depth testing rejects the hidden shell.
  group.renderOrder = -1
  for (const { pieces, name } of interior(scheme)) {
    const batches = new Map()
    for (const { material: m, g, action, item } of pieces) {
      if (item) {
        if (!loose.has(item)) loose.set(item, [])
        loose.get(item).push({ g, rgb: swatch(m, finishes) })
        offset += g.attributes.position.count
        continue
      }
      // Store real shelf, tabletop and drawer dimensions for portable objects.
      if (
        [
          'BoxGeometry',
          'CylinderGeometry',
          'LatheGeometry',
          'PlaneGeometry',
          'SphereGeometry',
        ].includes(g.type)
      ) {
        g.computeBoundingBox()
        const box = g.boundingBox,
          size = box.getSize(new T.Vector3())
        if (
          box.min.y < 2.15 &&
          box.max.y > 0.015 &&
          size.x * size.z + size.y * (size.x + size.z) > 0.026 &&
          (!action || !/^(shade|sheer|blind)/.test(action))
        ) {
          solids.push({
            box,
            action,
            round:
              ['CylinderGeometry', 'LatheGeometry'].includes(g.type) &&
              Math.abs(size.x - size.z) < 0.001,
          })
        }
      }
      if (m === 'splash') {
        group.add(new T.Mesh(g, glass))
        offset += g.attributes.position.count
        continue
      }
      if (m === 'mirror') mirrors.push(mirrorFor(g))
      const size = g.attributes.position.count
      const target = g.userData.panel ? flat(g) : g
      if (target === g) {
        const light = new Float32Array(3 * size)
        for (let i = 0; i < size; i++)
          for (let c = 0; c < 3; c++) light[3 * i + c] = samples[4 * (offset + i) + c] / 145
        g.setAttribute('sampleData', new T.BufferAttribute(light, 3))
      }
      const dim = new Uint8Array(target.attributes.position.count * 3)
      if (target === g)
        for (let i = 0; i < size; i++)
          for (let c = 0; c < 3; c++) dim[i * 3 + c] = dark[4 * (offset + i) + c]
      target.setAttribute('dim', new T.BufferAttribute(dim, 3))
      offset += size
      const c = [...swatch(m, finishes), finishes[m][1] || 0]
      const paint = new Uint8Array(4 * target.attributes.position.count)
      for (let i = 0; i < paint.length; i += 4) paint.set(c, i)
      target.setAttribute('finish', new T.BufferAttribute(paint, 4))
      if (!batches.has(action)) batches.set(action, [])
      batches.get(action).push(target)
    }
    for (const [action, opaque] of batches) {
      const geometry = mergeGeometries(opaque)
      const mesh = new T.Mesh(geometry, material)
      if (geometry.index.count > 2000) {
        const far = farIndex(opaque)
        if (far.count < geometry.index.count * 0.96) mesh.userData.levels = [geometry.index, far]
      }
      mesh.userData.action = action
      mesh.name = name
      mesh.geometry.computeBoundingBox()
      group.add(mesh)
    }
  }
  if (Math.ceil(offset / 1024) !== radiance.image.height)
    throw Error('Rebuild the interior lighting using tools/oak.sh')
  group.add(...mirrors)
  group.userData.prepare = visibility(group, mirrors, shared.detail)
  return group
}
