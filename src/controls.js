// Keep an independent owner for each thumb. A cancelled gesture, lost
// capture, or switch to another tab must always stop ongoing movement.
export function bindControls({
  canvas,
  getGestures,
  stick,
  jumpButton,
  pins,
  start,
  isWalking,
  look,
  tap,
  refresh,
  stop,
}) {
  const keys = new Set()
  const thumb = stick.querySelector('#nub')
  const locked = () => document.pointerLockElement === canvas
  const body = document.body
  let drag = null
  let stickId = null
  let jumpPending = false
  let focus = false,
    pushing = false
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
    pushing = false
    joyX = joyY = 0
    thumb.style.transform = 'none'
  }
  function clearInput() {
    getGestures?.()?.cancel()
    keys.clear()
    jumpPending = false
    drag = null
    stopStick()
    focus = false
    stop()
  }
  function release() {
    clearInput()
    if (locked()) document.exitPointerLock()
  }

  const label = start.querySelector('span')
  function fallback() {
    label.textContent = '鼠标未锁定，按住拖动或点此重试'
  }
  async function enter() {
    if (locked() || !isWalking()) return
    if (!canvas.requestPointerLock) return
    try {
      // Prefer device deltas without OS acceleration. Older browsers may
      // reject the option, ignore it or signal failure via pointerlockerror.
      try {
        await canvas.requestPointerLock({ unadjustedMovement: true })
      } catch (err) {
        if (err?.name !== 'NotSupportedError' && !(err instanceof TypeError)) throw err
        await canvas.requestPointerLock()
      }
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
      clearInput()
    }
    body.classList.toggle('playing', locked())
    refresh()
  })
  document.addEventListener('mousemove', (e) => {
    if (locked() && getGestures?.()?.move(e.movementX, e.movementY)) return
    if (locked() && isWalking()) look(e.movementX * 0.0017, e.movementY * 0.0017, true)
  })
  canvas.addEventListener('contextmenu', (e) => {
    if (locked()) e.preventDefault()
  })
  document.addEventListener('mousedown', (e) => {
    if (locked() && getGestures?.()?.down(e.button)) return
    if (locked() && e.button === 2) focus = true
  })
  document.addEventListener('mouseup', (e) => {
    if (locked()) getGestures?.()?.up(e.button)
    if (e.button === 2) focus = false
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
    const threshold = touch ? (drag.pin || !isWalking() ? 6 : 2) : 3
    if (!drag.moved && Math.hypot(dx, dy) < threshold) return
    // In a mobile walk, swiping right turns right. In a fixed photograph
    // the picture follows the finger, as it does when dragging with a mouse.
    const longSide = Math.max(canvas.clientWidth, canvas.clientHeight)
    const scale = Math.PI / Math.min(860, Math.max(540, longSide * 0.8))
    const step = touch && isWalking() ? scale : -2 / canvas.clientHeight
    look(dx * step, dy * step, e.pointerType === 'mouse')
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
    if (e.pointerType === 'mouse' && isWalking() && getGestures?.()?.dismiss()) return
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
    const deflection = Math.min(1, Math.max(0, (distance / radius - 0.08) / 0.92))
    const magnitude = deflection * (0.58 + 0.42 * deflection)
    // Sprint only beyond the top of the pad. Hysteresis prevents flicker.
    pushing = y < -r.height * (pushing ? 0.46 : 0.57)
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

  // Queue the press until the next frame, even if released immediately.
  // A separate touch can jump while the other fingers steer and look.
  function requestJump() {
    if (isWalking()) jumpPending = true
  }
  jumpButton.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    requestJump()
  })
  jumpButton.addEventListener('click', (e) => {
    if (e.detail === 0) requestJump()
  })

  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release()
  })
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.target.matches?.('input')) return
    if (e.code === 'Space' && isWalking()) {
      if (!locked() && e.target.closest?.('button')) return
      e.preventDefault()
      if (!e.repeat) requestJump()
      return
    }
    if (e.code === 'Escape' && locked()) release()
    if (e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  const held = (...codes) => +codes.some((k) => keys.has(k))
  function motion() {
    const jump = jumpPending && isWalking()
    jumpPending = false
    return {
      jump,
      forward: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - joyY,
      right: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + joyX,
      fast: pushing || held('ShiftLeft', 'ShiftRight'),
      crouch: isWalking() && held('KeyC'),
      focus,
    }
  }
  return { enter, release, clearInput, motion }
}
