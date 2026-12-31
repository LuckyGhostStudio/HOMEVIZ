// Keep an independent owner for each thumb. A cancelled gesture, lost
// capture, or switch to another tab must always stop ongoing movement.
export function bindControls({ canvas, stick, pins, start, isWalking, look, tap, refresh }) {
  const keys = new Set()
  const thumb = stick.querySelector('#nub')
  const locked = () => document.pointerLockElement === canvas
  const body = document.body
  let drag = null
  let stickId = null
  let joyX = 0,
    joyY = 0

  function touchLayout(on) {
    body.classList.toggle('touch', on)
  }
  touchLayout(matchMedia('(pointer: coarse)').matches)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') touchLayout(true)
      if (e.pointerType === 'mouse' && e.target === canvas && stickId === null) touchLayout(false)
    },
    true,
  )

  function stopStick() {
    stickId = null
    joyX = joyY = 0
    thumb.style.transform = 'none'
  }
  function release() {
    keys.clear()
    drag = null
    stopStick()
    if (locked()) document.exitPointerLock()
  }

  const label = start.querySelector('span')
  function fallback() {
    label.textContent = '鼠标未锁定，按住拖动或点此重试'
  }
  function enter() {
    if (locked() || !isWalking()) return
    if (!canvas.requestPointerLock) return
    try {
      // Some browsers return void and signal failure only via pointerlockerror.
      canvas.requestPointerLock()?.catch(fallback)
    } catch {
      fallback()
    }
  }
  if (!canvas.requestPointerLock) {
    label.textContent = '拖动环视'
    start.disabled = true
  }
  start.onclick = enter
  document.addEventListener('pointerlockerror', fallback)
  document.addEventListener('pointerlockchange', () => {
    drag = null
    if (locked()) {
      if (!isWalking()) return release()
      stopStick()
      start.blur()
      label.textContent = '点击画面进入第一人称'
    } else {
      keys.clear()
    }
    body.classList.toggle('playing', locked())
    refresh()
  })
  document.addEventListener('mousemove', (e) => {
    if (locked() && isWalking()) look(e.movementX * 0.0025, e.movementY * 0.0025)
  })

  function beginLook(e, pin = null) {
    if (e.button !== 0 || locked() || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, pin }
  }
  canvas.addEventListener('pointerdown', (e) => beginLook(e))
  // Transfer touch capture to the canvas, so a swipe that happens to start
  // on a room marker turns the camera instead of jumping to that room.
  pins.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return
    e.preventDefault()
    beginLook(e, e.target.closest('.pin'))
  })
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || locked()) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    const touch = e.pointerType === 'touch'
    if (!drag.moved && Math.hypot(dx, dy) < (touch ? 6 : 3)) return
    // In a mobile walk, swiping right turns right. In a fixed photograph
    // the picture follows the finger, as it does when dragging with a mouse.
    const longSide = Math.max(canvas.clientWidth, canvas.clientHeight)
    const scale = Math.PI / Math.min(860, Math.max(540, longSide * 0.8))
    const step = touch && isWalking() ? scale : -2 / canvas.clientHeight
    look(dx * step, dy * step)
    drag.x = e.clientX
    drag.y = e.clientY
    drag.moved = true
    if (touch) body.classList.add('practiced')
  })
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    const { moved, pin } = drag
    drag = null
    if (moved) return
    if (pin) return pin.click()
    if (e.pointerType === 'mouse' && isWalking()) enter()
    else tap(e.clientX, e.clientY)
  })
  function cancelDrag(e) {
    if (drag?.id === e.pointerId) drag = null
  }
  canvas.addEventListener('pointercancel', cancelDrag)
  canvas.addEventListener('lostpointercapture', cancelDrag)

  function steer(e) {
    if (e.pointerId !== stickId) return
    const r = stick.getBoundingClientRect()
    const x = e.clientX - r.left - r.width / 2
    const y = e.clientY - r.top - r.height / 2
    const radius = r.width * 0.31
    const distance = Math.hypot(x, y)
    // A small neutral zone prevents drift while resting a thumb on the pad.
    const magnitude = Math.min(1, Math.max(0, (distance / radius - 0.1) / 0.9))
    joyX = (x / (distance || 1)) * magnitude
    joyY = (y / (distance || 1)) * magnitude
    thumb.style.transform = `translate(${joyX * 81}%,${joyY * 81}%)`
    if (magnitude && e.pointerType === 'touch') body.classList.add('practiced')
  }
  stick.addEventListener('pointerdown', (e) => {
    if (stickId !== null || e.button !== 0) return
    stick.setPointerCapture(e.pointerId)
    stickId = e.pointerId
    steer(e)
  })
  stick.addEventListener('pointermove', steer)
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(event, (e) => {
      if (stickId === e.pointerId) stopStick()
    })
  }

  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release()
  })
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.code === 'Escape' && locked()) release()
    if (e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  const held = (...codes) => +codes.some((k) => keys.has(k))
  function motion() {
    return {
      forward: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - joyY,
      right: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + joyX,
      fast: held('ShiftLeft', 'ShiftRight'),
    }
  }
  return { release, motion }
}
