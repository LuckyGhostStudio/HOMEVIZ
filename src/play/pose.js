import { MathUtils } from 'three'
import { ground } from '../motion.js'

const smooth = (t) => t * t * t * (10 + t * (6 * t - 15))
const mix = MathUtils.lerp
export const shortTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
// Keep the camera independent of the walk collider during weight transfers.
// Interaction state is committed atomically, never leaving a player in a chair.
export function posture(pos, life, options) {
  let transition,
    lying = false,
    rest
  function pose() {
    return {
      ...pos,
      y: pos.level + (life.seat ? life.seat.seat[3] : options.eye),
      blend: Number(!!life.seat),
      recline: Number(lying),
    }
  }
  function sample() {
    const b = pose()
    if (lying) {
      const single = life.seat.id === 'singleBed'
      b.x = single ? 8.26 : life.seat.id === 'guestBed' ? 13.13 : 15.39
      b.z = single ? 1.19 : life.seat.id === 'guestBed' ? 1.13 : 5.5
      b.y = ground(b.x, b.z, pos.scheme) + 0.79
    }
    if (!transition) return b
    const { a, time, length } = transition
    const t = smooth(Math.min(1, time / length))
    const v = { ...b }
    for (const key of ['x', 'y', 'z', 'pitch', 'blend', 'recline']) v[key] = mix(a[key], b[key], t)
    v.heading = a.heading + shortTurn(a.heading, b.heading) * t
    return v
  }
  function change(fn, duration) {
    const a = sample()
    fn()
    if (!life.seat) lying = false
    transition = { a, time: 0, length: options.effects ? duration : 0.18 }
  }
  return {
    change,
    sample,
    lie() {
      if (!life.seat?.id.endsWith('Bed')) return
      change(() => {
        lying = !lying
        if (lying) {
          rest = [pos.heading, pos.pitch]
          pos.heading = life.seat.id === 'singleBed' ? Math.PI : -Math.PI / 2
          pos.pitch = 0.44
        } else [pos.heading, pos.pitch] = rest
      }, 0.75)
    },
    cancel() {
      lying = false
      transition = null
    },
    tick(dt) {
      if (!life.seat) lying = false
      if (!transition) return false
      transition.time += dt
      if (transition.time >= transition.length) transition = null
      return true
    },
    get active() {
      return !!transition
    },
    get lying() {
      return lying
    },
  }
}
