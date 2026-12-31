// The four bedroom openings are not interchangeable. Three have five lights,
// one has bare concrete reveals opening onto the equipment ledge. Dimensions
// are inferred from the visible edges, not an order schedule for fabrication.
export const bays = [
  { left: 9.1, right: 12.22, north: false, a: 9.88, b: 11.72 },
  { left: 12.38, right: 15.8, north: false, a: 13.15, b: 15.0 },
  { left: 10.6, right: 13.52, north: true, a: 11.11, b: 12.97 },
  { left: 13.68, right: 15.8, north: true, a: 14.18, b: 15.1, bath: true },
]
export const kitchenWindow = [0.62, 1.49, 0.91, 2.2]
export const bathWindow = [6.43, 7.08, 1.44, 2.32]
export const platformZ = 0.5
export const bareOpening = [7.99, 9.79, 0.93, 2.3]

// Assemble each fixed pane and rebated sash separately. The thin pale
// perimeter is outside the charcoal frames, on both faces of the reveal.
export function windowFrame(box, [l, r, lo, hi], z, inward, type) {
  const bath = type === 'bath' || type === 'high'
  const profile = (tag, x, X, y, Y, depth, offset = 0) => {
    const mid = z + inward * offset
    box(tag, x, mid - depth / 2, X, mid + depth / 2, y, Y, false)
  }
  const ring = (mat, x, X, y, Y, w, d, offset) => {
    profile(mat, x, X, y, y + w, d, offset)
    profile(mat, x, X, Y - w, Y, d, offset)
    profile(mat, x, x + w, y + w, Y - w, d, offset)
    profile(mat, X - w, X, y + w, Y - w, d, offset)
  }
  ring('trim', l, r, lo, hi, 0.024, 0.132, 0)
  const x = l + 0.024,
    X = r - 0.024,
    y = lo + 0.024,
    Y = hi - 0.024
  ring('frame', x, X, y, Y, 0.044, 0.082, 0)
  function panel(a, b, c, d, rebate) {
    if (rebate) ring('frame', a, b, c, d, 0.047, 0.068, 0.024)
    const w = rebate ? 0.047 : 0
    ring('gasket', a + w, b - w, c + w, d - w, 0.009, 0.028, 0.012)
    profile(
      bath ? 'frost' : 'glass',
      a + w + 0.009,
      b - w - 0.009,
      c + w + 0.009,
      d - w - 0.009,
      0.012,
      0.009,
    )
  }
  const left = x + 0.044,
    right = X - 0.044,
    base = y + 0.044,
    top = Y - 0.044
  if (type === 'high' || type === 'kitchen') {
    panel(left, right, base, top, true)
    return
  }
  function split(a, b) {
    const rail = lo + (hi - lo) * (bath ? 0.29 : 0.305)
    profile('frame', a, b, rail - 0.037, rail + 0.037, 0.082)
    panel(a, b, base, rail - 0.037, false)
    panel(a, b, rail + 0.037, top, true)
  }
  if (bath) {
    split(left, right)
    return
  }
  const third = (r - l) / 3
  const m = l + third,
    n = r - third
  for (const t of [m, n]) profile('frame', t - 0.038, t + 0.038, base, top, 0.082)
  split(left, m - 0.038)
  panel(m + 0.038, n - 0.038, base, top, false)
  split(n + 0.038, right)
}
