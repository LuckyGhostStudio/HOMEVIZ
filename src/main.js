import './style.css'
import { Vector3, Raycaster } from 'three'
import {
  createIcons,
  Columns2,
  CircleHelp,
  Maximize,
  Minimize,
  MapPin,
  Expand,
  Mouse,
  LayoutGrid,
  Map as MapIcon,
  Ruler,
  SlidersHorizontal,
  RotateCcw,
  ChevronUp,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  ChevronsLeftRight,
  X,
  Box,
} from 'lucide'
import { bindControls } from './controls.js'
import { createView } from './view.js'
import { plan } from './map.js'
import { spawn, ground, setLayout } from './motion.js'
import { createMouseTurn } from './mouse.js'
import { createWalker } from './walk.js'
import { rooms, roomAt, surveys, inspections } from './places.js'

const $ = (s) => document.querySelector(s)
const icons = () =>
  createIcons({
    icons: {
      Columns2,
      CircleHelp,
      Maximize,
      Minimize,
      MapPin,
      Expand,
      Mouse,
      LayoutGrid,
      Map: MapIcon,
      Ruler,
      SlidersHorizontal,
      RotateCcw,
      ChevronUp,
      ChevronRight,
      ChevronDown,
      ChevronLeft,
      ChevronsLeftRight,
      X,
      Box,
    },
  })
const plates = import.meta.glob('./assets/*cutaway.webp', { eager: true, import: 'default' })
const thumbnails = import.meta.glob('./assets/rooms/*.webp', { eager: true, import: 'default' })
const canvas = $('#scene'),
  modal = $('#modal'),
  panel = $('#panel')
const hasTour = !!window.HOMEVIZ_TOUR
if (!hasTour) $('#compare').innerHTML = '<i data-lucide="box"></i><span>三维俯瞰</span>'
icons()

const loader = $('#loader')
loader.classList.add('loading')
loader.querySelector('p').textContent = '正在载入三维空间'
let view
try {
  view = await createView(canvas)
} catch (e) {
  loader.classList.remove('loading')
  loader.querySelector('p').textContent = '无法载入场景，请使用支持 WebGL 2 的浏览器并开启硬件加速'
  throw e
}
const schemeNames = { oak: '现代原木', minimal: '现代简约' }
const params = new URLSearchParams(location.search)
const initialStyle = params.get('style')
const balconyButtons = [...document.querySelectorAll('#balcony button')]
const modes = balconyButtons.map((button) => button.dataset.mode)
let selected = modes.includes(params.get('balcony')) ? params.get('balcony') : null
let lastDesign =
  initialStyle === 'minimal' || (initialStyle !== 'oak' && location.protocol === 'file:')
    ? 'minimal'
    : 'oak'
const pos = spawn(params.get('room') === '3' ? 3 : 2, initialStyle === 'bare' ? null : lastDesign)
const balconyMode = () => selected ?? (pos.scheme === 'minimal' ? 'glazed' : 'open')
// Shared comparison view from the aisle next to the sofa, facing the glazing.
const atWindow = { x: 5.1, z: 5.78, heading: (176 * Math.PI) / 180, pitch: (-6 * Math.PI) / 180 }
if (params.get('view') === 'window' && params.get('room') !== '3') Object.assign(pos, atWindow)
let guardTimer
function showLayout() {
  const mode = balconyMode()
  view.furnish(pos.scheme, mode)
  $('#balcony').hidden = !pos.scheme
  for (const button of balconyButtons)
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  clearTimeout(guardTimer)
  $('#guardNote').hidden = !pos.scheme || mode !== 'clear'
  if (!$('#guardNote').hidden) guardTimer = setTimeout(() => ($('#guardNote').hidden = true), 3800)
  for (const tab of document.querySelectorAll('#themes button')) {
    tab.setAttribute('aria-pressed', String(tab.id === (pos.scheme || 'bare')))
  }
}
showLayout()
const walker = createWalker()
const defaults = {
  eye: 1.6,
  speed: 2.05,
  sensitivity: 1,
  brightness: 1,
  pins: true,
  softMouse: true,
  effects: !matchMedia('(prefers-reduced-motion: reduce)').matches,
}
const options = { ...defaults }
const preferencesKey = 'homeviz.controls.v1'
try {
  const saved = JSON.parse(localStorage.getItem(preferencesKey))
  if (Number.isFinite(saved?.sensitivity) && saved.sensitivity >= 0.3 && saved.sensitivity <= 2.5)
    options.sensitivity = saved.sensitivity
  if (Number.isFinite(saved?.speed) && saved.speed >= 0.6 && saved.speed <= 3.2)
    options.speed = saved.speed
  if (typeof saved?.softMouse === 'boolean') options.softMouse = saved.softMouse
  if (typeof saved?.effects === 'boolean') options.effects = saved.effects
} catch {
  /* Local files and private browsers may disable storage. */
}
function rememberControls() {
  const { speed, sensitivity, effects, softMouse } = options
  try {
    localStorage.setItem(preferencesKey, JSON.stringify({ speed, sensitivity, effects, softMouse }))
  } catch {
    /* Keep current options in memory. */
  }
}
let dirty = true,
  current = -1,
  mapScheme = null,
  mapBalcony = null,
  measuring = false,
  comparing = false,
  split = 0.5,
  photoReady = false,
  station = 2
const points = []
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const deg = Math.PI / 180

function shareLayout() {
  if (!location.protocol.startsWith('http')) return
  const url = new URL(location.href)
  url.searchParams.set('style', pos.scheme || 'bare')
  if (selected) url.searchParams.set('balcony', selected)
  if (pos.x !== atWindow.x || pos.z !== atWindow.z) url.searchParams.delete('view')
  if (roomAt(pos.x, pos.z)?.id === 3) url.searchParams.set('room', '3')
  else url.searchParams.delete('room')
  history.replaceState(null, '', url)
}
function selectBalcony(mode) {
  if (!pos.scheme || comparing || mode === balconyMode()) return
  selected = mode
  points.length = 0
  showLayout()
  shareLayout()
  banner()
  dirty = true
}
for (const button of balconyButtons) button.onclick = () => selectBalcony(button.dataset.mode)

let relocateTimer
function applyLayout(scheme) {
  if (comparing || scheme === pos.scheme) return
  if (scheme) lastDesign = scheme
  points.length = 0
  const moved = setLayout(pos, scheme)
  if (moved) controls.clearInput()
  showLayout()
  shareLayout()
  clearTimeout(relocateTimer)
  $('#relocate').hidden = !moved
  if (moved) relocateTimer = setTimeout(() => ($('#relocate').hidden = true), 1800)
  banner()
  dirty = true
}
$('#bare').onclick = () => applyLayout(null)
for (const scheme of Object.keys(schemeNames)) $('#' + scheme).onclick = () => applyLayout(scheme)

function updateMap() {
  const id = comparing ? station : roomAt(pos.x, pos.z).id
  const scheme = comparing ? null : pos.scheme
  const mode = scheme ? balconyMode() : 'open'
  if (id !== current || mapScheme !== scheme || mapBalcony !== mode) {
    if (!comparing && current !== -1 && (id === 3) !== (current === 3)) shareLayout()
    mapBalcony = mode
    mapScheme = scheme
    current = id
    $('#current').textContent = rooms[id].name
    $('#map').innerHTML = plan(id, false, scheme, mode)
  }
  for (const el of document.querySelectorAll('.locator')) {
    el.setAttribute('transform', `translate(${pos.x} ${pos.z}) rotate(${pos.heading / deg})`)
  }
}
function goToRoom(id) {
  modal.close()
  if (comparing) {
    openStation(id)
    return
  }
  controls.clearInput()
  Object.assign(pos, spawn(id, pos.scheme))
  if (params.get('view') === 'window') shareLayout()
  points.length = 0
  banner()
  dirty = true
}
function banner() {
  $('#hints').hidden = measuring || comparing
  $('#inspection').hidden = !comparing || !photoReady
  $('#notice').hidden = !measuring && (!comparing || photoReady)
  $('#notice').textContent = comparing
    ? '正在载入实景…'
    : ['点选物体表面，设置测量起点', '请选择测量终点', '模型直线距离 · 再次点选重新测量'][
        points.length
      ]
}
function setMeasure(on) {
  if (on) controls.release()
  measuring = on
  points.length = 0
  $('#measure').classList.toggle('active', on)
  document.body.classList.toggle('measuring', on)
  dirty = true
  banner()
}
function drawMeasure() {
  const svg = $('#dimension'),
    label = $('#distance')
  const projected = points.map((p) => p.clone().project(view.camera))
  const hide = !points.length || projected.some((p) => p.z > 1 || p.z < -1)
  svg.toggleAttribute('hidden', hide)
  label.hidden = hide || points.length < 2
  if (hide) return
  const line = svg.querySelector('line')
  const dots = svg.querySelectorAll('circle')
  let x = 0,
    y = 0
  for (let i = 0; i < 2; i++) {
    const p = projected[i] || projected[0]
    const px = ((1 + p.x) * innerWidth) / 2,
      py = ((1 - p.y) * innerHeight) / 2
    x += px / 2
    y += py / 2
    line.setAttribute('x' + (i + 1), px)
    line.setAttribute('y' + (i + 1), py)
    dots[i].setAttribute('cx', px)
    dots[i].setAttribute('cy', py)
  }
  if (points.length === 2) {
    label.style.left = x + 'px'
    label.style.top = y + 'px'
    label.textContent = points[0].distanceTo(points[1]).toFixed(2) + ' m'
  }
}

// Place the balcony and kitchen markers above the new seats. Occlude them with the active geometry.
const locations = [
  [3.72, -0.68],
  [4.65, 2.48],
  [5.54, 5.26],
  [5.01, 8.21],
  [1.3, 5.5],
  [11.18, 2.1],
  [9.72, 2.2],
  [9.06, -0.43],
  [10.1, 3.6],
  [9.8, 5.35],
  [6.77, 2.45],
  [12.93, 3.66],
  [14.63, 1.06],
]
const hotspots = rooms.map(({ name, id }) => {
  const btn = document.createElement('button')
  btn.className = 'pin'
  btn.innerHTML = `<span>${name}<i data-lucide="chevron-right"></i></span>`
  btn.onclick = () => goToRoom(id)
  $('#hotspots').append(btn)
  const [x, z] = locations[id]
  const original = new Vector3(x, ground(x, z) + 0.095, z)
  const fitted = {
    2: [4.902, 0.095, 5.26],
    3: [4.66, 1.1, 8.2],
    4: [1.3, 1.2, 5.5],
    5: [11.09, 0.13, 2.31],
    6: [9.73, 0.13, 2.33],
    9: [9.74, 0.15, 4.68],
    10: [6.77, 0.12, 2.47],
    12: [14.61, 0.12, 1.19],
  }[id]
  return { id, btn, original, design: fitted ? new Vector3(...fitted) : original }
})
icons()
// Occlusion depends on the line from the eye to the room, not the
// viewing angle. Cache it across turns instead of raycasting every frame.
const ray = new Raycaster()
const origin = new Vector3()
let testedScheme, testedMode
const occluded = new Map()
function showHotspots() {
  if (document.pointerLockElement === canvas) return
  const seen = []
  if (
    !origin.equals(view.camera.position) ||
    pos.scheme !== testedScheme ||
    testedMode !== balconyMode()
  ) {
    origin.copy(view.camera.position)
    testedScheme = pos.scheme
    testedMode = balconyMode()
    occluded.clear()
  }
  for (const { id, btn, original, design } of hotspots) {
    btn.hidden = true
    if (!options.pins || comparing || measuring || current === id) continue
    const point = pos.scheme ? design : original
    const p = point.clone().project(view.camera)
    if (Math.abs(p.x) > 0.89 || p.y < -0.53 || p.y > 0.56 || p.z >= 1 || p.z <= 0) continue
    if (!occluded.has(id)) {
      const delta = point.clone().sub(origin)
      ray.far = delta.length() - 0.015
      ray.set(origin, delta.normalize())
      occluded.set(id, ray.far > 8.4 || ray.intersectObjects(view.targets, false).length > 0)
    }
    if (occluded.get(id)) continue
    const x = ((1 + p.x) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2
    if (seen.some(([a, b]) => Math.abs(x - a) < 105 && Math.abs(y - b) < 66)) continue
    seen.push([x, y])
    btn.style.left = x + 'px'
    btn.style.top = y + 'px'
    btn.hidden = false
  }
}
let before
function setAngle(index) {
  const views = inspections[station]
  const { yaw, pitch } = views[index]
  pos.heading = yaw * deg
  pos.pitch = pitch * deg
  split = 0.5
  $('#divider').style.left = '50%'
  $('#stationName').textContent = rooms[station].name
  for (const [i, btn] of [$('#angleA'), $('#angleB')].entries()) {
    btn.textContent = views[i].label
    btn.setAttribute('aria-pressed', String(index === i))
  }
  dirty = true
}
$('#prevRoom').onclick = () => openStation((station + rooms.length - 1) % rooms.length)
$('#nextRoom').onclick = () => openStation((station + 1) % rooms.length)
$('#angleA').onclick = () => setAngle(0)
$('#angleB').onclick = () => setAngle(1)
async function openStation(id) {
  station = id
  const [x, z, , front] = surveys[id]
  Object.assign(pos, { x, z, level: ground(x, z) })
  setAngle(0)
  // A cached panorama can finish loading before the next animation frame.
  // Keep both station labels and the map in sync even during that interval.
  updateMap()
  photoReady = false
  $('#split').hidden = true
  dirty = true
  banner()
  try {
    if (!(await view.reference.load(id, front))) return
    photoReady = true
    $('#split').hidden = false
    dirty = true
    banner()
  } catch (e) {
    toggleCompare(false)
    console.error(e)
  }
}
function toggleCompare(on) {
  if (!hasTour) {
    openDialog('overview')
    return
  }
  controls.release()
  comparing = on
  if (on) {
    view.furnish(null)
    $('#balcony').hidden = $('#guardNote').hidden = true
  } else showLayout()
  $('#themes').hidden = on
  setMeasure(false)
  $('#compare').classList.toggle('active', on)
  $('#compare span').textContent = on ? '退出对照' : '实景对照'
  $('#measure').disabled = on
  $('#stick').hidden = on
  document.body.classList.toggle('comparing', on)
  if (on) {
    before = { ...pos }
    openStation(current)
  } else {
    view.reference.cancel()
    photoReady = false
    $('#split').hidden = true
    Object.assign(pos, before)
    banner()
    dirty = true
  }
}
const divider = $('#divider')
const slide = (e) => {
  split = clamp(e.clientX / innerWidth, 0.015, 0.985)
  divider.style.left = split * 100 + '%'
  dirty = true
}
divider.onpointerdown = (e) => {
  divider.setPointerCapture(e.pointerId)
  slide(e)
}
divider.onpointermove = (e) => {
  if (divider.hasPointerCapture(e.pointerId)) slide(e)
}
function reset() {
  if (comparing) toggleCompare(false)
  setMeasure(false)
  goToRoom(2)
}
function openDialog(kind) {
  controls.release()
  modal.className = kind
  const styled = comparing ? null : pos.scheme
  const mode = styled ? balconyMode() : 'open'
  const suffix = mode === 'open' ? '' : mode + '-'
  $('h2').textContent = {
    switch: '切换房间',
    plan: '户型图',
    help: '漫游指南',
    settings: '漫游设置',
    overview: (schemeNames[styled] || '毛坯') + ' · 三维俯瞰',
  }[kind]
  if (kind === 'switch') {
    const thumbnail = (id) =>
      thumbnails[
        './assets/rooms/' +
          (styled ? styled + '-' : '') +
          (id === 2 || id === 3 ? suffix : '') +
          id +
          '.webp'
      ]
    panel.innerHTML =
      '<div id="gallery">' +
      rooms
        .map(
          ({ name, id }) =>
            `<button data-id="${id}" class="${id === current ? 'active' : ''}"><img alt="" src="${thumbnail(id)}"><span>${name}</span></button>`,
        )
        .join('') +
      '</div>'
  } else if (kind === 'plan') {
    panel.innerHTML =
      plan(current, true, styled, mode) +
      '<p>点选房间前往 · 轴线尺寸单位 mm · 上方为北</p><button id="showPlate">查看三维俯瞰</button>'
    $('#showPlate').onclick = () => openDialog('overview')
    updateMap()
  } else if (kind === 'overview') {
    const plate = plates['./assets/' + (styled ? styled + '-' + suffix : '') + 'cutaway.webp']
    panel.innerHTML = `<img class="plate" src="${plate}" alt="银河中南里户型去顶俯瞰"><button id="showPlan">打开户型图选择房间</button>`
    $('#showPlan').onclick = () => openDialog('plan')
  } else if (kind === 'settings') {
    panel.innerHTML =
      [
        ['eye', '视点高度', 1.1, 1.95, 0.01, ' m'],
        ['sensitivity', '转头灵敏度', 0.3, 2.5, 0.05, '×'],
        ['speed', '行走速度', 0.6, 3.2, 0.1, ' m/s'],
        ['brightness', '画面亮度', 0.65, 1.65, 0.05, '×'],
      ]
        .map(
          ([k, label, min, max, step, unit]) =>
            `<div><label for="${k}">${label}<output>${options[k].toFixed(2)}${unit}</output></label><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" data-unit="${unit}" value="${options[k]}" ${comparing && (k === 'eye' || k === 'speed') ? 'disabled' : ''}></div>`,
        )
        .join('') +
      `<label>显示房间跳转标记<input type="checkbox" id="pins" ${options.pins ? 'checked' : ''}></label>
      <label>柔和鼠标转向<input type="checkbox" id="softMouse" ${options.softMouse ? 'checked' : ''}></label>
      <label>步伐起伏与快跑视野<input type="checkbox" id="effects" ${options.effects ? 'checked' : ''}></label>
      <p><small>${comparing ? '对照中固定实拍机位，退出后可调整视点。' : '视点高度从所在房间地面起算。'}</small></p><button id="restore">恢复默认设置</button>`
    for (const el of panel.querySelectorAll('input'))
      el.oninput = () => {
        options[el.id] = el.type === 'checkbox' ? el.checked : Number(el.value)
        if (['sensitivity', 'speed', 'effects', 'softMouse'].includes(el.id)) rememberControls()
        if (el.type !== 'checkbox')
          el.previousSibling.querySelector('output').textContent =
            options[el.id].toFixed(2) + el.dataset.unit
        dirty = true
      }
    $('#restore').onclick = () => {
      Object.assign(options, defaults)
      rememberControls()
      dirty = true
      openDialog(kind)
    }
  } else {
    panel.innerHTML = `
      <p>宜昌银河中南里 · 135-1 户型<br>约 135.29 m² 建筑面积 · 四室两厅两卫</p>
      <h3>全屋方案对比</h3>
      <p>北次卧为双人客房，北次卧 2 为单人房，南次卧为带沙发床的书房。主卧经衣帽区进入主卫。点顶部方案切换。电脑按 B 对比两套装修，按 V 在毛坯与刚看的装修之间切换。遇到家具时站位会自动调整。</p>
      <p>现代原木以橡木和暖色织物为主。现代简约采用浅灰石材、暖白柜门和深色细框，客房改用 1.20 米床，阳台改为双人长椅。分享当前网址可以直接打开所选方案。</p>
      <h3>阳台封窗</h3>
      <p>点右上方的阳台选项或按 G，可从原地对比开放阳台、封窗留栏和封窗无栏。中间为固定观景玻璃，两侧各有一扇通风窗。无栏仅用于比较视野。普通封窗不能直接代替防护栏，拆改前须由专业人员核实防坠性能、固定节点及当地和物业要求。</p>
      <h3>移动与观察</h3>
      <p>电脑上单击画面后，直接移动鼠标转头。用 WASD 或方向键移动，按空格跳跃，按住 Shift 快跑、C 蹲下、鼠标右键放大观察。Esc 释放鼠标。也可以按住鼠标拖动画面环视。默认开启柔和鼠标转向，可减轻快速转头时的抖动。喜欢原先的直接响应，可在设置中关闭它，步伐起伏独立控制。</p>
      <p>手机上用左下摇杆走路，同时在右侧滑动转头。轻推慢走，向上推过摇杆外圈快跑，点右下角「跳跃」起跳。可在设置中调整转头灵敏度。</p>
      <p>点选地面标记或房间缩略图跳转。按 M 展开户型图，R 回到客餐厅。设备平台隔着高窗台，请从户型图进入或离开。</p>
      <h3>核对模型</h3>
      <p>${hasTour ? '实景对照时暂时恢复毛坯，固定在相近机位。左右拖动分界线，拖动画面可同步环视。点击房间名旁的箭头逐间对照，点击两个角度名称可对准同一处细节。' : '可从三维俯瞰核对房间布局。'}测距时依次点击两处表面，可查看模型中的三维直线距离。</p>
      <p><small>户型按实拍左右翻转。净高暂取 2.76 m，墙厚、开口和标高为估算，窗外为示意。北次卧 2 朝设备平台的洞口在实拍时未见窗框。该处新窗、两卫完成面、门柜、灯具与设备均为设计示意。模型仅供空间核对，施工前请实测。</small></p>`
  }
  if (!modal.open) modal.showModal()
}
panel.onclick = (e) => {
  const el = e.target.closest('[data-id]')
  if (el) goToRoom(Number(el.dataset.id))
}
panel.onkeydown = (e) => {
  if (e.target.matches('g[data-id]') && (e.key === 'Enter' || e.key === ' '))
    goToRoom(Number(e.target.dataset.id))
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      modal.close()
  }
}
$('#close').onclick = () => modal.close()
for (const key of ['switch', 'plan', 'help', 'settings'])
  $('#' + key).onclick = () => openDialog(key)
$('#mini').onclick = () => openDialog('plan')
$('#reset').onclick = reset
$('#compare').onclick = () => toggleCompare(!comparing)
$('#measure').onclick = () => setMeasure(!measuring)
$('#fullscreen').hidden = !document.fullscreenEnabled
$('#fullscreen').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => {
  const el = $('#fullscreen')
  el.title = document.fullscreenElement ? '退出全屏' : '全屏'
  el.setAttribute('aria-label', el.title)
  el.innerHTML =
    '<i data-lucide="' + (document.fullscreenElement ? 'minimize' : 'maximize') + '"></i>'
  icons()
}

const mouseTurn = createMouseTurn()
function turn(dx, dy) {
  pos.heading += dx
  pos.pitch = clamp(pos.pitch - dy, -1.49, 1.49)
  dirty = true
}

const controls = bindControls({
  canvas,
  stick: $('#stick'),
  jumpButton: $('#jump'),
  pins: $('#hotspots'),
  start: $('#startLook'),
  stop() {
    mouseTurn.reset()
    walker.reset()
    if (!comparing) pos.level = ground(pos.x, pos.z, pos.scheme)
    document.body.classList.remove('airborne')
    dirty = true
  },
  refresh: () => {
    dirty = true
  },
  isWalking: () => !measuring && !comparing && !modal.open,
  look(dx, dy, mouse) {
    const scale = options.sensitivity / Math.max(1, walker.zoom)
    if (mouse && options.softMouse && !comparing && !measuring)
      mouseTurn.add(dx * scale * 0.8, dy * scale * 0.8)
    else turn(dx * scale, dy * scale)
  },
  tap(x, y) {
    if (!measuring) return
    const hit = view.pick(x, y)
    if (!hit) {
      $('#notice').textContent = '未选中实体，请点选墙面、地面或家具'
      return
    }
    if (points.length === 2) points.length = 0
    points.push(hit.point)
    dirty = true
    banner()
  },
})
window.addEventListener('keydown', (e) => {
  if (modal.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'KeyV') applyLayout(pos.scheme ? null : lastDesign)
  if (e.code === 'KeyB') applyLayout(lastDesign === 'minimal' ? 'oak' : 'minimal')
  if (e.code === 'KeyG') selectBalcony(modes[(modes.indexOf(balconyMode()) + 1) % modes.length])
  if (e.code === 'KeyM') openDialog('plan')
  if (e.code === 'KeyR') reset()
  if (e.code === 'Escape') {
    if (comparing) toggleCompare(false)
    if (measuring) setMeasure(false)
  }
})
window.onresize = () => {
  view.resize()
  dirty = true
}
let last = performance.now()
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, 0.1)
  last = t
  if (!comparing && !modal.open && dt > 0) {
    mouseTurn.advance(dt, turn)
    const input = controls.motion()
    const wasAirborne = walker.airborne
    if (walker.advance(pos, input, options, dt)) dirty = true
    if (wasAirborne !== walker.airborne) document.body.classList.toggle('airborne', walker.airborne)
  }
  if (view.adapt(t, dirty) || dirty) {
    view.draw(
      pos,
      comparing ? surveys[station][2] : options.eye + (measuring ? 0 : walker.eyeOffset),
      options.brightness,
      photoReady ? split : 0,
      comparing || measuring ? 1 : walker.zoom,
    )
    updateMap()
    drawMeasure()
    showHotspots()
    dirty = false
  }
  requestAnimationFrame(frame)
}
frame(last)
loader.hidden = true
