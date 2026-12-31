import { ceiling, ground, move } from './motion.js'

// A standing jump peaks at 37 cm and lasts just under half a second.
const launchSpeed = 3.05,
  gravity = 12.5,
  crown = 0.115

// Movement lives in camera-local axes. Turning always changes direction on
// the current frame, even at a sprint. The mouse itself has no easing.
export function createWalker() {
  let side = 0,
    forward = 0,
    phase = 0,
    bob = 0,
    height = 0,
    zoom = 1

  let airborne = false,
    vertical = 0,
    landingTime = 0

  function reset() {
    airborne = false
    vertical = landingTime = 0
    side = forward = phase = bob = height = 0
    zoom = 1
  }

  function advance(pos, input, options, dt) {
    if (dt <= 0) return false
    const { speed, eye, effects } = options
    const { crouch, focus, fast } = input
    if (input.jump && !airborne && !crouch) {
      airborne = true
      vertical = launchSpeed
      landingTime = 0
    }
    const sprint = fast && !crouch && !focus
    const pace = speed * (crouch ? 0.48 : focus ? 0.55 : sprint ? 1.75 : 1)
    const length = Math.hypot(input.forward, input.right)
    const targetSide = (input.right * pace) / Math.max(1, length)
    const targetForward = (input.forward * pace) / Math.max(1, length)
    const oldX = pos.x,
      oldZ = pos.z

    if (length || side || forward) {
      const ds = targetSide - side,
        df = targetForward - forward
      const reversing = forward * targetForward + side * targetSide < 0
      const ramp = !length ? 0.04 : reversing ? 0.037 : 0.09
      const acceleration = Math.max(speed, pace, Math.hypot(side, forward)) / ramp
      const duration = Math.hypot(ds, df) / acceleration
      const t = Math.min(dt, duration)
      const fraction = duration ? t / duration : 1
      // Integrate the velocity ramp, including any time at full speed in
      // this frame. A brief tap and the stopping distance are FPS-independent.
      const right = targetSide * dt - ds * t * (1 - fraction / 2)
      const ahead = targetForward * dt - df * t * (1 - fraction / 2)
      side = fraction === 1 ? targetSide : side + ds * fraction
      forward = fraction === 1 ? targetForward : forward + df * fraction
      const s = Math.sin(pos.heading),
        c = Math.cos(pos.heading)
      move(pos, s * ahead + c * right, -c * ahead + s * right)
    }

    const travel = Math.hypot(pos.x - oldX, pos.z - oldZ)
    const stride = Math.min(1.45, travel / (speed * dt))
    const animated = effects && !focus && !crouch
    // Integrate feet in world coordinates, so crossing onto the balcony
    // or a recessed bathroom floor changes the landing, not the trajectory.
    const floor = ground(pos.x, pos.z, pos.furnished)
    let level = pos.level
    if (airborne) {
      level += (vertical - (gravity * dt) / 2) * dt
      vertical -= gravity * dt
      const limit = ceiling(pos.x, pos.z, pos.furnished) - eye - crown
      if (level > limit) {
        level = limit
        vertical = Math.min(0, vertical)
      }
      if (level <= floor) {
        level = floor
        airborne = false
        vertical = 0
        landingTime = animated ? 0.16 : 0
      }
    } else {
      level = damp(level, floor, 16, dt)
    }
    // Drive footsteps from actual distance, never from keys held against a wall.
    if (!airborne) phase = (phase + (travel * Math.PI * 2) / 0.81) % (2 * Math.PI)
    landingTime = Math.max(0, landingTime - dt)
    const landing = 0.022 * Math.sin((Math.PI * landingTime) / 0.16)
    const step = airborne ? 0 : Math.sin(phase) * 0.009 * stride
    const nextBob = damp(bob, animated ? step - landing : 0, 29, dt)
    const nextHeight = damp(height, crouch ? -Math.min(0.53, eye - 0.9) : 0, 20, dt)
    const targetZoom = focus ? 1.65 : 1 - (animated && sprint ? 0.05 * Math.min(1, stride) : 0)
    const nextZoom = damp(zoom, targetZoom, focus ? 26 : 18, dt)
    const changed =
      travel > 0 ||
      bob !== nextBob ||
      height !== nextHeight ||
      zoom !== nextZoom ||
      pos.level !== level
    bob = nextBob
    height = nextHeight
    zoom = nextZoom
    pos.level = level
    return changed
  }

  return {
    advance,
    reset,
    get airborne() {
      return airborne
    },
    get eyeOffset() {
      return height + bob
    },
    get zoom() {
      return zoom
    },
  }
}

function damp(from, to, rate, dt) {
  const d = (from - to) * Math.exp(-rate * dt)
  return Math.abs(d) < 0.0001 ? to : to + d
}
