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
import { createView } from './view.js'
import plate from './assets/cutaway.webp'
import { plan } from './map.js'
import { spawn, move, ground } from './motion.js'
import { rooms, roomAt, surveys } from './places.js'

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
const thumbnails = import.meta.glob('./assets/rooms/*.webp', { eager: true, import: 'default' })
const canvas = $('#scene'),
  modal = $('#modal'),
  panel = $('#panel')
const hasTour = !!window.HOMEVIZ_TOUR
if (!hasTour) $('#compare').innerHTML = '<i data-lucide="box"></i><span>三维俯瞰</span>'
icons()

let view
try {
  view = await createView(canvas)
} catch (e) {
  $('#loader p').textContent = '无法载入场景，请使用支持 WebGL 2 的浏览器并开启硬件加速'
  throw e
}
const pos = spawn(2)
const defaults = { eye: 1.6, speed: 1.7, brightness: 1, pins: true }
const options = { ...defaults }
let dirty = true,
  current = -1,
  measuring = false,
  comparing = false,
  split = 0.5,
  photoReady = false,
  station = 2
const keys = new Set()
let joyX = 0,
  joyY = 0,
  drag = null
const points = []
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const deg = Math.PI / 180

function updateMap() {
  const id = comparing ? station : roomAt(pos.x, pos.z).id
  if (id !== current) {
    current = id
    $('#current').textContent = rooms[id].name
    $('#map').innerHTML = plan(id)
  }
  for (const el of document.querySelectorAll('.locator')) {
    el.setAttribute('transform', `translate(${pos.x} ${pos.z}) rotate(${pos.heading / deg})`)
  }
}
function jump(id) {
  modal.close()
  if (comparing) {
    openStation(id)
    return
  }
  Object.assign(pos, spawn(id))
  points.length = 0
  banner()
  dirty = true
}
function banner() {
  $('#hints').hidden = measuring || comparing
  $('#notice').hidden = !measuring && !comparing
  $('#notice').textContent = comparing
    ? photoReady
      ? '拖动分界线对照 · 拖动画面环视'
      : '正在载入实景…'
    : ['点选墙面或地面，设置测量起点', '请选择测量终点', '模型直线距离 · 再次点选重新测量'][
        points.length
      ]
}
function setMeasure(on) {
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

// Keep a hotspot on the floor of the destination, hidden through solid walls.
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
  btn.onclick = () => jump(id)
  $('#hotspots').append(btn)
  const [x, z] = locations[id]
  return { id, btn, point: new Vector3(x, ground(x, z) + 0.095, z) }
})
icons()
const ray = new Raycaster()
function showHotspots() {
  const seen = []
  for (const { id, btn, point } of hotspots) {
    btn.hidden = true
    if (!options.pins || comparing || measuring || current === id) continue
    const p = point.clone().project(view.camera)
    if (Math.abs(p.x) > 0.89 || p.y < -0.53 || p.y > 0.56 || p.z >= 1 || p.z <= 0) continue
    const delta = point.clone().sub(view.camera.position)
    ray.far = delta.length() - 0.015
    if (ray.far > 8.4) continue
    ray.set(view.camera.position, delta.normalize())
    if (ray.intersectObjects(view.scene.children.slice(0, 2)).length) continue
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
async function openStation(id) {
  station = id
  const [x, z, , front, yaw] = surveys[id]
  Object.assign(pos, { x, z, level: ground(x, z), heading: yaw * deg, pitch: 0 })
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
  comparing = on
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
  jump(2)
}
function openDialog(kind) {
  release()
  if (document.pointerLockElement) document.exitPointerLock()
  modal.className = kind
  $('h2').textContent = {
    switch: '切换房间',
    plan: '户型图',
    help: '漫游指南',
    settings: '漫游设置',
    overview: '三维俯瞰',
  }[kind]
  if (kind === 'switch') {
    panel.innerHTML =
      '<div id="gallery">' +
      rooms
        .map(
          ({ name, id }) =>
            `<button data-id="${id}" class="${id === current ? 'active' : ''}"><img alt="" src="${thumbnails['./assets/rooms/' + id + '.webp']}"><span>${name}</span></button>`,
        )
        .join('') +
      '</div>'
  } else if (kind === 'plan') {
    panel.innerHTML =
      plan(current, true) +
      '<p>点选房间前往 · 轴线尺寸单位 mm · 上方为北</p><button id="showPlate">查看三维俯瞰</button>'
    $('#showPlate').onclick = () => openDialog('overview')
    updateMap()
  } else if (kind === 'overview') {
    panel.innerHTML = `<img class="plate" src="${plate}" alt="银河中南里毛坯模型去顶俯瞰"><button id="showPlan">打开户型图选择房间</button>`
    $('#showPlan').onclick = () => openDialog('plan')
  } else if (kind === 'settings') {
    panel.innerHTML =
      [
        ['eye', '视点高度', 1.1, 1.95, 0.01, ' m'],
        ['speed', '行走速度', 0.6, 3.2, 0.1, ' m/s'],
        ['brightness', '画面亮度', 0.65, 1.65, 0.05, '×'],
      ]
        .map(
          ([k, label, min, max, step, unit]) =>
            `<label for="${k}">${label}<output>${options[k].toFixed(2)}${unit}</output></label><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" data-unit="${unit}" value="${options[k]}" ${comparing && k !== 'brightness' ? 'disabled' : ''}>`,
        )
        .join('') +
      `<label>显示房间跳转标记<input type="checkbox" id="pins" ${options.pins ? 'checked' : ''}></label>
      <p><small>${comparing ? '对照中固定实拍机位，退出后可调整视点。' : '视点高度从所在房间地面起算。'}</small></p><button id="restore">恢复默认设置</button>`
    for (const el of panel.querySelectorAll('input'))
      el.oninput = () => {
        options[el.id] = el.type === 'checkbox' ? el.checked : Number(el.value)
        if (el.type !== 'checkbox')
          el.previousSibling.querySelector('output').textContent =
            options[el.id].toFixed(2) + el.dataset.unit
        dirty = true
      }
    $('#restore').onclick = () => {
      Object.assign(options, defaults)
      dirty = true
      openDialog(kind)
    }
  } else {
    panel.innerHTML = `
      <p>宜昌银河中南里 · 135-1 户型<br>约 135.29 m² 建筑面积 · 四室两厅两卫</p>
      <h3>移动与观察</h3>
      <p>拖动画面环视，用 WASD、方向键或摇杆移动。按住 Shift 快走。电脑上双击画面可锁定鼠标，按 Esc 释放。</p>
      <p>点选地面标记或房间缩略图跳转。按 M 展开户型图，R 回到客餐厅。设备平台隔着高窗台，请从户型图进入或离开。</p>
      <h3>核对模型</h3>
      <p>${hasTour ? '实景对照固定在相近机位。左右拖动分界线，拖动画面可同步环视，切换房间可更换机位。' : '可从三维俯瞰核对房间布局。'}测距时依次点击两个建筑表面，可查看模型中的三维直线距离。</p>
      <p><small>户型按实拍左右翻转。净高暂取 2.76 m，墙厚、开口和标高为估算，窗外为示意。模型仅供空间核对，施工前请实测。</small></p>`
  }
  if (!modal.open) modal.showModal()
}
panel.onclick = (e) => {
  const el = e.target.closest('[data-id]')
  if (el) jump(Number(el.dataset.id))
}
panel.onkeydown = (e) => {
  if (e.target.matches('g[data-id]') && (e.key === 'Enter' || e.key === ' '))
    jump(Number(e.target.dataset.id))
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      modal.close()
  }
}
$('#close').onclick = () => modal.close()
for (const key of ['switch', 'plan', 'help', 'settings']) $('#' + key).onclick = () => openDialog(key)
$('#mini').onclick = () => openDialog('plan')
$('#reset').onclick = reset
$('#compare').onclick = () => toggleCompare(!comparing)
$('#measure').onclick = () => setMeasure(!measuring)
$('#fullscreen').hidden = !document.fullscreenEnabled
$('#fullscreen').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => {
  const el = $('#fullscreen')
  el.title = document.fullscreenElement ? '退出全屏' : '全屏'
  el.setAttribute('aria-label', el.title)
  el.innerHTML = '<i data-lucide="' + (document.fullscreenElement ? 'minimize' : 'maximize') + '"></i>'
  icons()
}

function look(dx, dy) {
  pos.heading += dx
  pos.pitch = clamp(pos.pitch - dy, -1.49, 1.49)
  dirty = true
}
canvas.onpointerdown = (e) => {
  if (document.pointerLockElement || drag) return
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
}
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId || document.pointerLockElement) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 3) return
  const scale = ((view.camera.fov * deg) / canvas.clientHeight) * 1.4
  look(-dx * scale, -dy * scale)
  drag.x = e.clientX
  drag.y = e.clientY
  drag.moved = true
}
canvas.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return
  if (!drag.moved && measuring) {
    const hit = view.pick(e.clientX, e.clientY)
    if (hit) {
      if (points.length === 2) points.length = 0
      points.push(hit.point)
      dirty = true
      banner()
    } else {
      $('#notice').textContent = '未选中实体，请点选墙面、地面或窗框'
    }
  }
  drag = null
}
canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag = null
}
canvas.ondblclick = (e) => {
  if (!measuring && !comparing && canvas.requestPointerLock && matchMedia('(pointer:fine)').matches) {
    canvas.requestPointerLock()?.catch(() => {})
  }
}
document.onmousemove = (e) => {
  if (document.pointerLockElement === canvas) look(e.movementX * 0.0025, e.movementY * 0.0025)
}
const stick = $('#stick')
function steer(e) {
  const r = stick.getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2
  const length = Math.max(r.width * 0.31, Math.hypot(dx, dy))
  joyX = dx / length
  joyY = dy / length
  $('#nub').style.transform = `translate(${joyX * 81}%,${joyY * 81}%)`
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  steer(e)
}
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) steer(e)
}
stick.onlostpointercapture = () => {
  joyX = joyY = 0
  $('#nub').style.transform = 'none'
}
function release() {
  keys.clear()
  drag = null
  stick.onlostpointercapture()
}
window.onblur = release
window.onkeydown = (e) => {
  if (modal.open) return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  keys.add(e.code)
  if (e.repeat) return
  if (e.code === 'KeyM') openDialog('plan')
  if (e.code === 'KeyR') reset()
  if (e.code === 'Escape') {
    if (comparing) toggleCompare(false)
    if (measuring) setMeasure(false)
  }
}
window.onkeyup = (e) => keys.delete(e.code)
window.onresize = () => {
  view.resize()
  dirty = true
}
const held = (...codes) => +codes.some((k) => keys.has(k))
let last = performance.now()
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, 0.1)
  last = t
  if (!comparing && !modal.open) {
    const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - joyY
    const right = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + joyX
    if (forward || right) {
      const len =
        (options.speed * dt * (held('ShiftLeft', 'ShiftRight') ? 1.8 : 1)) /
        Math.max(1, Math.hypot(forward, right))
      const s = Math.sin(pos.heading),
        c = Math.cos(pos.heading)
      move(pos, (s * forward + c * right) * len, (-c * forward + s * right) * len)
      dirty = true
    }
    const y = ground(pos.x, pos.z)
    if (Math.abs(pos.level - y) > 0.0005) {
      pos.level += (y - pos.level) * (1 - Math.exp(-16 * dt))
      dirty = true
    }
  }
  if (dirty) {
    view.draw(
      pos,
      comparing ? surveys[station][2] : options.eye,
      options.brightness,
      photoReady ? split : 0,
    )
    updateMap()
    drawMeasure()
    showHotspots()
    dirty = false
  }
  requestAnimationFrame(frame)
}
frame(last)
$('#loader').hidden = true
