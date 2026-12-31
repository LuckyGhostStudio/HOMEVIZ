import { findSpace } from './step.js'
import * as T from 'three'
import { periods } from '../life/engine.js'
import { target } from '../life/motion.js'
import { roomAt, rooms } from '../places.js'
import { posture } from './pose.js'
import { select, reachPoint, syncTarget } from './focus.js'
import { avatar } from './avatar.js'
import { content } from './items.js'
import { loadPhysics, simulate } from './physics.js'
import { hands } from './handling.js'
import { soundscape } from './sound.js'
import './hud.css'

const $ = (s) => document.querySelector(s)
const roomOf = (p) => roomAt(p.x, p.z)?.id
const draggable = (a) => a && (a.pivot || a.delta || a.curtain || a.blind)
const smooth = T.MathUtils.smoothstep
const V = T.Vector3
// Assigning even identical textContent replaces the text node and can force
// a new layout and paint over the moving WebGL canvas.
function writeText(element, value) {
  if (element.textContent !== value) element.textContent = value
}

export function game({
  pos,
  view,
  life,
  controls,
  options,
  canvas,
  invalidate,
  notify,
  menu,
  measuring,
  paused,
  initial,
}) {
  const scene = view.scene,
    camera = view.camera
  const body = document.body,
    hand = $('#hand'),
    more = $('#context'),
    extra = $('#extraHint'),
    hud = $('#livingHud'),
    place = $('#place'),
    timeOfDay = $('#timeOfDay span'),
    handLabel = hand.querySelector('span'),
    second = $('#secondary'),
    reticle = $('#reticle')
  const touch = () => body.classList.contains('touch')
  const locked = () => document.pointerLockElement === canvas
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const light = new T.HemisphereLight(0xfffaf4, 0xd4bba4, 2.3)
  const key = new T.DirectionalLight(0xfff2dd, 1.5)
  key.position.set(-0.6, 1, 1)
  scene.add(light, key)
  const sound = soundscape(),
    actor = avatar(scene, invalidate, notify),
    pose = posture(pos, life, options)
  const ray = new T.Raycaster()
  const pointerNdc = new T.Vector2()
  const eligible = []
  let world,
    sim,
    carry,
    active = false,
    preferred = initial,
    scheme,
    candidates = [],
    roomTargets = [],
    selected,
    grabbing,
    inspectDrag = false
  let sidestep
  let keyMenu = false,
    choices = [],
    choiceIndex = 0,
    pending,
    clock = 0,
    downTimer,
    reach,
    frameDt = 0,
    nearMenu = false
  const enabled = () => active && !paused() && !measuring()
  function hideMenu() {
    keyMenu = false
    choices = []
    more.hidden = true
    body.classList.remove('choosing')
    nearMenu = false
  }
  function cancel() {
    pointer = null
    sidestep = null
    if (grabbing) reach = null
    inspectDrag = false
    pending = grabbing = null
    menuMotion = 0
    clearTimeout(downTimer)
    hideMenu()
  }
  function relocate() {
    cancel()
    pose.cancel()
    reach = null
    if (carry?.held) carry.place(true)
  }
  function mode(on) {
    preferred = on
    if (on && measuring()) $('#measure').click()
    controls.release()
    if (!on) relocate()
    syncMode()
    if (location.protocol.startsWith('http')) {
      const u = new URL(location.href)
      if (on) u.searchParams.delete('mode')
      else u.searchParams.set('mode', 'design')
      history.replaceState(null, '', u)
    }
  }
  function syncMode() {
    active = !!scheme && preferred
    body.classList.toggle('play-mode', active)
    hud.hidden = !active
    $('#toLife').hidden = !scheme
    $('#actions').hidden = true
    actor.show(active)
    if (world) world.plates.forEach((a) => (a.mesh.visible = active))
    sound.pause(!active)
    invalidate()
  }
  function setup(next) {
    if (next !== scheme) {
      relocate()
      sim?.free()
      world?.dispose()
      sound.silence()
      carry = sim = world = null
      scheme = next
      if (next) {
        const here = (world = content(view.inventory, next, scene, material))
        loadPhysics()
          .then((R) => {
            if (world !== here) return
            sim = simulate(R, view.inventory, world.items, life, (a, v) =>
              sound.cue(a.kind, a.mesh.position.toArray(), v),
            )
            carry = hands(camera, sim, world, sound, notify)
            invalidate()
          })
          .catch((err) => {
            console.error(err)
            notify('物理模块载入失败，可刷新重试')
          })
      }
    }
    selected = null
    candidates = []
    roomTargets = []
    eligible.length = 0
    if (world) {
      for (const action of [...life.actions, ...world.plates]) {
        if (!action.point || !life.enabled(action)) continue
        for (const side of action.curtain ? ['L', 'R'] : ['']) {
          const small = !!action.switch
          candidates.push({
            action,
            side,
            box: target(action, 0, side),
            small,
            range: small ? 1.85 : action.id === 'tv' ? 3.35 : action.seat ? 1.94 : 2.12,
          })
        }
      }
      for (const action of world.items)
        candidates.push({ action, small: true, box: action.mesh.geometry.boundingBox, range: 2.13 })
      // Doors can be reached from both sides and carried items can change rooms.
      // Preserve the original priority order when building the per-room lists.
      roomTargets = rooms.map(({ id }) =>
        candidates.filter(
          ({ action: a }) =>
            a.portable || id === a.room || /door/i.test(a.id) || (a.curtain && id === 3),
        ),
      )
    }
    syncMode()
  }
  function reset() {
    relocate()
    sim?.reset()
    setup(scheme)
  }
  function detect(x, y) {
    if (!enabled() || pose.active) return
    // The reticle is always at NDC (0,0). Only a direct tap needs CSS dimensions.
    if (x === undefined) pointerNdc.set(0, 0)
    else pointerNdc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
    ray.setFromCamera(pointerNdc, camera)
    eligible.length = 0
    for (const c of roomTargets[roomOf(pos)] ?? []) {
      const a = c.action
      if (a === life.seat || a === carry?.held || life.seat?.requires === a.id) continue
      if (a.portable) {
        if (!carry || camera.position.distanceToSquared(a.mesh.position) > 5.9) continue
        if (a.kind === 'can' && !a.used && life.value('fridge') < 0.52) continue
        c.matrix = a.mesh.matrixWorld
      } else if (draggable(a)) syncTarget(c, life.value(a.id))
      eligible.push(c)
    }
    return select(ray.ray, eligible, selected?.action.id + (selected?.side || ''), sim?.block)
  }
  function resolve(c) {
    const a = c?.action
    if (a?.id.startsWith('chair') && life.value(a.id) >= 0.999 && !life.seat)
      return life.actions.find((t) => t.requires === a.id)
    return a
  }
  function label(a) {
    if (a.portable) return '拿起' + a.name
    if (a.switch) return (view.uniforms.circuits.value[a.room].y ? '关' : '开') + '灯'
    if (a.seat) return life.seat === a ? '起身' : '坐下 · ' + a.name
    const state = life.goal(a.id) >= 0.5 ? 1 : 0
    return (a.verb || ['打开', '关闭'])[state] + a.name
  }
  function leave() {
    if (!life.seat) return
    const b = pose.sample()
    pose.change(() => life.stand(), 0.58)
    reach = null
    sound.cue('cloth', [b.x, b.y, b.z])
    invalidate()
  }
  function action(a, c, fromStep = false) {
    if (!a || pose.active || sidestep) return
    if (!fromStep && a.block && !life.seat && options.effects) {
      const space = findSpace(pos, a, life.value(a.id), life.goal(a.id) >= 0.5 ? 0 : 1)
      if (space) {
        sidestep = { ...space, start: clock, a, c }
        invalidate()
        return
      }
    }
    if (a.seat) {
      if (a === life.seat) return leave()
      controls.clearInput()
      pose.change(() => life.run(a), 0.72)
      sound.cue('cloth', [pos.x, 1, pos.z])
      invalidate()
      return
    }
    const p = c?.point || new V(...a.point)
    if (a.portable) {
      carry.take(a)
      reach = null
      invalidate()
      return
    }
    const before = life.goal(a.id)
    if (a.switch) life.switchLight(a.room)
    else life.run(a)
    if (before === life.goal(a.id) && !a.switch) return
    const kind = a.curtain || a.blind ? 'cloth' : a.pivot ? 'door' : a.delta ? 'slide' : 'switch'
    sound.cue(kind, p.toArray())
    if (!carry?.held)
      reach = {
        a,
        side: c?.side,
        start: clock,
        duration: a.curtain ? 1.25 : draggable(a) ? 0.69 : 0.44,
      }
    invalidate()
  }
  function nearby() {
    const here = roomOf(pos)
    return candidates
      .filter(
        ({ action: a }) =>
          a.room === here &&
          a.point &&
          a !== life.seat &&
          !a.portable &&
          (!a.switch || a.room === here),
      )
      .map((c) => ({
        c,
        p: reachPoint(c.action, life.value(c.action.id), c.side, camera.position),
      }))
      .map(({ c, p }) => ({ c, p, d: camera.position.distanceTo(p) }))
      .filter(
        ({ c, d, p }) =>
          d < c.range &&
          !sim?.block(new T.Ray(camera.position, p.clone().sub(camera.position).normalize()), d, c),
      )
      .sort((a, b) => a.d - b.d)
      .map((t) => t.c)
  }
  function actions(c, all = false) {
    const result = []
    const add = (label, run) => {
      if (!result.some((item) => item.label === label)) result.push({ label, run })
    }
    const held = carry?.held
    if (held) {
      const place = () => carry.place()
      const use = () => {
        if (held.kind === 'remote') action(life.actions.find((a) => a.id === 'tv'))
        else carry.sip()
      }
      if (held.kind === 'remote') add(life.goal('tv') ? '关闭电视' : '打开电视', use)
      if (['can', 'cup'].includes(held.kind)) add('喝一口', use)
      add(carry.placement ? '放在这里' : '放手', place)
      add(carry.checking ? '结束查看' : '拿近查看', () => carry.inspect())
      if (life.seat) add('起身', leave)
      if (resolve(c)?.seat && resolve(c) !== life.seat)
        add(label(resolve(c)), () => action(resolve(c), c))
      else if (c && !c.action.portable && draggable(c.action))
        add(label(c.action), () => action(c.action, c))
      add('放回原处', () => carry.putBack())
    } else {
      const a = resolve(c)
      if (a) {
        add(label(a), () => action(a, c))
        if (a !== c.action) add(label(c.action), () => action(c.action, c))
        if (draggable(a) && !a.id.startsWith('chair') && a.id !== 'coffee')
          add('开到一半', () => {
            if (!life.drag(a, 0.5)) notify('请让出开合空间')
          })
      }
      if (life.seat?.id.endsWith('Bed')) add(pose.lying ? '坐起来' : '躺下休息', () => pose.lie())
      if (life.seat) add('起身', leave)
      if (life.seat?.id === 'sofa') {
        const tv = life.actions.find((a) => a.id === 'tv')
        add(label(tv), () => action(tv))
        add(life.period === 5 ? '结束观影' : '观影模式', () =>
          life.choose(life.period === 5 ? 0 : 5),
        )
      }
      if (all || !result.length) {
        for (const item of nearby()) {
          const other = resolve(item)
          if (result.length >= 4) break
          add(label(other), () => action(other, item))
        }
        if (all) add(life.lights ? '关灯' : '开灯', () => life.lamp())
      }
    }
    return result
  }
  function execute(item) {
    cancel()
    if (!item) return notify('走近物品，朝它看过去')
    item.run()
    invalidate()
  }
  function drawMenu() {
    more.replaceChildren(
      ...choices.map((item, i) => {
        const b = document.createElement('button')
        b.textContent = item.label
        b.setAttribute('aria-pressed', i === choiceIndex)
        b.onclick = () => execute(item)
        return b
      }),
    )
  }
  function showMenu(c) {
    if (pose.active) return
    choices = actions(c, true)
    if (!choices.length) return
    menuMotion = 0
    keyMenu = pending?.source === 'key'
    pending = null
    choiceIndex = 0
    nearMenu = true
    body.classList.add('choosing')
    more.hidden = false
    drawMenu()
  }
  function step(delta) {
    if (!choices.length) return
    choiceIndex = (choiceIndex + choices.length + delta) % choices.length
    drawMenu()
  }
  function begin(source) {
    if (!enabled() || pose.active) return false
    if (nearMenu) {
      execute(choices[choiceIndex])
      return true
    }
    if (sidestep) return true
    if (pending) return true
    const c = selected
    if (!c && !life.seat && !carry?.held && source === 'hand') {
      showMenu(null)
      return true
    }
    pending = {
      source,
      c,
      option: c || life.seat || carry?.held ? actions(c)[0] : null,
      dx: 0,
      dy: 0,
    }
    if (source !== 'mouse')
      downTimer = setTimeout(() => {
        if (pending) showMenu(c)
      }, 380)
    return true
  }
  let menuMotion = 0
  function move(dx, dy) {
    if (!enabled()) return false
    if (nearMenu) {
      menuMotion += dy
      if (Math.abs(menuMotion) > 32) {
        step(Math.sign(menuMotion))
        menuMotion = 0
      }
      return true
    }
    if ((inspectDrag || carry?.checking) && carry?.held) {
      carry.rotate(dx, dy)
      invalidate()
      return true
    }
    const a = pending?.c?.action
    if (!pending || pending.source === 'key' || !draggable(a) || carry?.held) return false
    pending.dx += dx
    pending.dy += dy
    if (!grabbing) {
      if (Math.hypot(pending.dx, pending.dy) < 5) return true
      clearTimeout(downTimer)
      const project = (t) => reachPoint(a, t, pending.c.side).project(camera)
      const d = project(1).sub(project(0))
      const x = d.x * innerWidth,
        y = -d.y * innerHeight
      const len = Math.hypot(x, y)
      // A pull directly toward the player has almost no screen travel.
      const side = Math.abs(x) > Math.abs(y) && len > 64
      const sign = side ? Math.sign(x) : a.blind ? 1 : Math.sign(y) || 1
      grabbing = { side, sign, initial: life.value(a.id) }
      if (a.id.startsWith('chair')) grabbing.offset = a.delta.map((v) => v * grabbing.initial)
      reach = { a, side: pending.c.side, start: clock, duration: Infinity }
      sound.cue(a.pivot ? 'door' : 'slide', pending.c.point.toArray(), 0.55)
    }
    const scale = touch() ? 108 : 198
    if (grabbing.offset) {
      const cos = Math.cos(pos.heading),
        sin = Math.sin(pos.heading)
      const dx = (pending.dx * 0.58) / scale,
        dz = (pending.dy * 0.58) / scale
      const [x, , z] = grabbing.offset
      if (!life.moveChair(a, x + cos * dx - sin * dz, z + sin * dx + cos * dz))
        notify('需要给餐椅留出空间')
      return true
    }
    const delta = (grabbing.side ? pending.dx : pending.dy) * grabbing.sign
    if (!life.drag(a, grabbing.initial + delta / scale)) notify('请让出开合空间')
    return true
  }
  function end(source) {
    if (nearMenu && source === 'key' && keyMenu) {
      execute(choices[choiceIndex])
      return
    }
    if (!pending || pending.source !== source) return
    if (grabbing) {
      cancel()
      invalidate()
      return
    }
    execute(pending.option)
  }
  function tap(x, y) {
    if (nearMenu) {
      cancel()
      return
    }
    if (carry?.checking) {
      carry.inspect()
      invalidate()
      return
    }
    const c = detect(x, y)
    if (c || carry?.held) execute(actions(c)[0])
  }
  let pointer
  hand.onpointerdown = (e) => {
    if (e.button || pointer != null) return
    e.preventDefault()
    hand.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
    begin('hand')
  }
  hand.onpointermove = (e) => {
    if (e.pointerId !== pointer?.id) return
    move(e.clientX - pointer.x, e.clientY - pointer.y)
    pointer.x = e.clientX
    pointer.y = e.clientY
  }
  hand.onpointerup = (e) => {
    if (e.pointerId !== pointer?.id) return
    pointer = null
    end('hand')
  }
  hand.onpointercancel = () => {
    pointer = null
    cancel()
  }
  hand.onclick = (e) => {
    if (!e.detail && e.pointerType === undefined) execute(actions(selected)[0])
  }
  $('#secondary').onclick = () => {
    if (carry?.held) carry.place()
    else leave()
    invalidate()
  }
  $('#guide').onclick = () => menu('help')
  $('#toLife').onclick = () => mode(true)
  $('#toDesign').onclick = () => mode(false)
  $('#location').onclick = () => menu('switch')
  $('#enterWalk').onclick = () => controls.enter()
  $('#timeOfDay').onclick = () => life.choose((life.period + 1) % periods.length)
  const audioButton = $('#volume')
  audioButton.setAttribute('aria-pressed', sound.enabled)
  audioButton.onclick = () => {
    sound.toggle()
    audioButton.setAttribute('aria-pressed', sound.enabled)
    notify(sound.enabled ? '环境音已开启' : '已静音')
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!enabled()) return
      if (nearMenu) step(Math.sign(e.deltaY))
      else if (carry?.held) {
        carry.zoom(e.deltaY)
        invalidate()
      }
    },
    { passive: true },
  )
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') end('key')
  })
  function keyDown(e) {
    if (
      e.code === 'Tab' &&
      scheme &&
      !paused() &&
      !e.shiftKey &&
      (locked() || e.target === document.body || e.target === canvas)
    ) {
      e.preventDefault()
      mode(!active)
      return true
    }
    if (!enabled()) return false
    if (e.code === 'Escape') {
      cancel()
      return false
    }
    if (e.code === 'KeyE') {
      begin('key')
      return true
    }
    if (e.code === 'KeyF') {
      if (nearMenu) cancel()
      else showMenu(selected)
      return true
    }
    if (e.code === 'KeyQ' && carry?.held) {
      carry.place()
      invalidate()
      return true
    }
    if (e.code === 'KeyI' && carry?.held) {
      carry.inspect()
      invalidate()
      return true
    }
    if (e.code === 'KeyH') {
      menu('help')
      return true
    }
    if (nearMenu) {
      if (e.code === 'Enter') execute(choices[choiceIndex])
      if (e.code === 'ArrowDown') step(1)
      if (e.code === 'ArrowUp') step(-1)
      return true
    }
    return false
  }
  function guidance(a, held, mobile) {
    if (held)
      return mobile
        ? '长按互动查看更多 · 拿近后滑动旋转'
        : 'Q 放下　右键拖动旋转　滚轮调距离　I 查看'
    if (life.seat) return mobile ? '移动起身 · 长按互动查看更多' : '空格起身　长按 E 更多操作'
    if (!mobile && !locked()) return ''
    if (a?.id.startsWith('chair'))
      return mobile ? '拖动互动键移动餐椅' : '按住左键移动餐椅　长按 E 更多操作'
    if (draggable(a)) return mobile ? '拖动互动键控制开合' : '按住左键推拉　长按 E 更多操作'
    return ''
  }
  function hint() {
    if (!enabled()) return
    selected = grabbing ? pending.c : detect()
    const a = selected?.action
    const held = carry?.held
    const mobile = touch()
    const context = held || life.seat || selected
    // Keep the current hit point for instant input, without constructing a
    // menu of callbacks just to show the primary verb while looking around.
    let prompt = ''
    if (grabbing) prompt = Math.round(100 * life.value(a.id)) + '%'
    else if (context && !pose.active)
      prompt = held || !a ? actions(selected)[0]?.label : label(resolve(selected))
    const hideHand = !prompt && !mobile
    const hideSecond = !held && !life.seat
    writeText(place, rooms[roomOf(pos)]?.name ?? '住宅')
    writeText(timeOfDay, periods[life.period])
    if (hand.hidden !== hideHand) hand.hidden = hideHand
    if (!hideHand) writeText(handLabel, prompt || '附近')
    if (second.hidden !== hideSecond) second.hidden = hideSecond
    if (!hideSecond) writeText(second, held ? '放下' : '起身')
    reticle.classList.toggle('ready', !!selected || !!carry?.placement)
    hud.classList.toggle('engaged', !!context)
    writeText(extra, context ? guidance(a, held, mobile) : '')
  }
  function tick(dt) {
    frameDt = dt
    clock += dt
    if (!world) return false
    const movingAside = !!sidestep
    if (sidestep) {
      const { x, z, dx, dz, start, duration, a, c } = sidestep
      const t = smooth(clock - start, 0, duration)
      pos.x = x + t * dx
      pos.z = z + t * dz
      if (t >= 1) {
        sidestep = null
        action(a, c, true)
      }
    }
    const dynamic = sim?.tick(dt)
    const moving = pose.tick(dt)
    const anim = !!reach
    if (reach && clock - reach.start > reach.duration) reach = null
    return movingAside || dynamic || moving || anim || carry?.busy
  }
  function viewPose(eye) {
    if (!active || (!life.seat && !pose.active))
      return { ...pos, eye: options.eye, y: pos.level + eye, blend: 0, recline: 0 }
    const b = pose.sample()
    b.eye = options.eye
    if (life.seat) {
      const seat = (life.seat.seat[2] * Math.PI) / 180
      const bed = life.seat.id === 'singleBed' ? Math.PI : 1.5 * Math.PI
      b.bodyHeading = T.MathUtils.lerp(seat, bed, b.recline)
    }
    return b
  }
  function render(p, air) {
    if (!world) return
    const { daylight, circuits } = view.uniforms
    const room = roomOf(pos)
    const on = circuits.value[room]
    light.intensity = 0.25 + daylight.value * on.x * 1.65 + on.y * 0.88
    key.intensity = 0.33 + daylight.value * on.x * 1.25 + on.y * 0.44
    view.uniforms.fridgeLight.value = life.value('fridge')
    world.led.visible = life.value('fridge') > 0.12
    for (const a of world.plates) a.indicator.visible = circuits.value[a.room].y > 0
    // Closed refrigerator doors completely cover the original cans.
    for (const item of world.items) {
      if (item.kind !== 'can' || item.used) continue
      const visible = life.value('fridge') > 0.015
      item.mesh.visible = visible
      item.shadow.visible = visible
    }
    if (!active) return
    let contact = carry?.update(frameDt)
    if (!contact && reach && reach.a.id !== 'tv') {
      const { a, start, duration, side } = reach
      const weight =
        smooth(clock - start, 0, 0.15) * (1 - smooth(clock - start, duration - 0.2, duration))
      const point = reachPoint(a, life.value(a.id), side, camera.position)
      if (a.id.startsWith('door'))
        point.y -= 0.035 * Math.sin(Math.PI * Math.min(1, (clock - start) / 0.45))
      point.lerp(camera.position, 0.07)
      contact = { weight, point }
    }
    actor.update(camera, p, frameDt, contact, scheme, air)
    sound.update(camera, life, room, !pose.active && !life.seat, air)
  }
  return {
    setup,
    relocate,
    reset,
    hint,
    tick,
    keyDown,
    tap,
    render,
    viewPose,
    leave,
    mode,
    get active() {
      return active
    },
    get busy() {
      return pose.active || nearMenu || !!grabbing || !!sidestep
    },
    get rotating() {
      return !!carry?.checking
    },
    rotate(dx, dy) {
      carry.rotate(dx, dy)
      invalidate()
    },
    suspend(on) {
      cancel()
      sound.pause(on || !active)
    },
    gestures: {
      down(button) {
        if (button === 0) return begin('mouse')
        if (button === 2 && carry?.held) {
          inspectDrag = true
          return true
        }
      },
      up(button) {
        if (button === 2) inspectDrag = false
        else if (!button) end('mouse')
      },
      move,
      cancel,
      dismiss() {
        if (!nearMenu) return false
        cancel()
        return true
      },
    },
  }
}
