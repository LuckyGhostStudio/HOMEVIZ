// A very short, time-based filter for mouse deltas only. Apply most of the
// turn immediately at 60 Hz. Commit any remainder within 50 ms of release;
// there is neither an inertial tail nor an angle dead zone for fine aiming.
export function createMouseTurn() {
  let x = 0,
    y = 0,
    idle = 0
  function reset() {
    x = y = idle = 0
  }
  return {
    reset,
    add(dx, dy) {
      x += dx
      y += dy
      idle = 0
    },
    advance(dt, turn) {
      if ((!x && !y) || dt <= 0) return
      idle += dt
      const rest = idle >= 0.05 || Math.abs(x) + Math.abs(y) < 0.00008 ? 0 : Math.exp(-dt / 0.016)
      turn(x * (1 - rest), y * (1 - rest))
      x *= rest
      y *= rest
    },
  }
}
