// Only count consecutive rendered frames. The viewer normally sleeps when
// the camera stops, so the time between mouse movements is not a GPU sample.
export function createResolutionController() {
  let lastRender = 0
  let consecutive = false
  let pressure = 0
  let scale = 1
  let restored = false
  return function resolution(now, rendering) {
    if (!rendering) {
      consecutive = false
      pressure = 0
      // A brief pause between mouse sweeps isn't a reason to resize the
      // framebuffer twice. Restore detail only when the view has settled.
      if (now - lastRender > 1000) restored = true
      return restored ? 1 : scale
    }
    if (consecutive) {
      restored = false
      const ms = now - lastRender
      if (ms > 23) pressure = Math.max(0, pressure) + 1
      else if (ms < 18) pressure = Math.min(0, pressure) - 1
      else pressure = 0
      if (pressure >= 9) {
        scale = Math.max(0.6, scale - 0.2)
        pressure = 0
      } else if (pressure <= -120) {
        scale = Math.min(1, scale + 0.2)
        pressure = 0
      }
    }
    lastRender = now
    consecutive = true
    return restored ? 1 : scale
  }
}
