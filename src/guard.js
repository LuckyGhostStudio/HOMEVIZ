import { railLine } from './balcony.js'

// Profile dimensions in metres. Estimated from the living room, balcony,
// equipment ledge and vestibule panoramas. +normal points into the room.
export function buildGuards(box) {
  const film = []
  function guard(a, b, z, bays, barsPerBay, normal, side = false) {
    const run = (mat, l, r, depth, y, Y, solid = false, offset = 0) => {
      const at = z + normal * offset
      return box(
        mat,
        ...(side ? [at - depth / 2, l, at + depth / 2, r] : [l, at - depth / 2, r, at + depth / 2]),
        y,
        Y,
        solid,
      )
    }
    function wrap(style, left, right, bottom, top, depth) {
      film.push({ style, left, right, bottom, top, depth, normal, side, z, seed: film.length + 1 })
    }

    const start = a + 0.045,
      end = b - 0.045
    const span = (end - start) / bays
    run('cast', a, b, 0.195, -0.06, 0.095, true)
    run('rail', a, b, 0.032, 0.188, 0.216)
    run('rail', a, b, 0.031, 1.046, 1.069)
    run('rail', a, b, 0.054, 1.16, 1.193)
    wrap('cap', a, b, 1.046, 1.215, 0.043)
    for (let i = 0; i <= bays; i++) {
      const t = start + i * span
      run('rail', t - 0.022, t + 0.022, 0.048, 0.107, 1.183, true)
      run('rail', t - 0.049, t + 0.049, 0.088, 0.095, 0.108)
      for (const edge of [-0.036, 0.036])
        run('bolt', t + edge - 0.005, t + edge + 0.005, 0.01, 0.108, 0.115, false, 0.029)
      if (!barsPerBay) {
        // The vestibule has clear glass with blue tape on its frame.
        wrap('post', t - 0.024, t + 0.024, 0.114, 1.083, 0.025)
        if (i < bays) run('glass', t + 0.022, t + span - 0.022, 0.012, 0.216, 1.046)
      } else if (i < bays) {
        for (let j = 1; j < barsPerBay; j++) {
          const x = t + (j * span) / barsPerBay
          run('rail', x - 0.008, x + 0.008, 0.018, 0.215, 1.164)
        }
      }
    }
    if (!barsPerBay) return
    // The horizontal windings bridge three pickets at a time. Their
    // rhythm continues across structural posts, with open gaps between.
    const pitch = span / barsPerBay,
      count = barsPerBay * bays
    for (let j = -1; j <= count; j += 3) {
      const first = Math.max(0, j),
        last = Math.min(count, j + 2)
      if (first === last) continue
      wrap('panel', start + pitch * first - 0.011, start + pitch * last + 0.011, 0.193, 1.06, 0.026)
    }
  }
  guard(0.1, 8.9, railLine, 8, 8, -1)
  guard(7.6, 10.4, -0.79, 3, 7, 1)
  guard(1.51, 5.3, -1.89, 3, 0, 1)
  guard(-1.89, 0.6, 5.3, 2, 0, -1, true)
  return film
}

// Both the WebGL mesh and the Blender export use the same folded surface.
// The middle of a panel billows between supports. The hems are tensioned
// at the edges, with a different amount of slack on each piece.
export function filmMesh({ style, left, right, bottom, top, depth, z, normal, side, seed }) {
  const points = [],
    uv = [],
    triangles = []
  const cap = style === 'cap'
  const post = style === 'post'
  const profile = [
    [0, 0.64],
    [0.025, 0.66],
    [0.18, 0.68],
    [0.54, 0.74],
    [0.64, 0.87],
    [0.72, 0.97],
    [0.78, 1],
    [0.84, 0.97],
    [0.9, 0.88],
    [0.96, 0.63],
    [0.993, 0.32],
    [1, 0],
    [0.99, -0.36],
    [0.935, -0.76],
    [0.84, -0.95],
    [0.7, -0.98],
  ]
  const cols = cap ? Math.ceil((right - left) * 45) : post ? 6 : 16
  const rows = cap ? profile.length - 1 : 42
  const { sin, cos, PI } = Math
  const sag = post ? 0 : 0.007 + 0.009 * sin(seed * 10.67)
  for (let i = 0; i <= cols; i++) {
    const u = i / cols
    for (let j = 0; j <= rows; j++) {
      const v = cap ? profile[j][0] : j / rows
      let t = left + (right - left) * u
      let y = bottom + (top - bottom) * v
      const wave = sin(5 * seed + v * 36 + u * 1.5) + 0.44 * sin(2 * seed + v * 75 - u)
      let d
      if (cap) {
        const crease = sin(87 * t + seed - 4 * v) * sin(41 * t + 3 * v + seed)
        d = depth * profile[j][1] + 0.0016 * crease
        y += 0.002 * crease + 0.006 * (1 - v) * sin(18 * t + seed)
      } else {
        const tension = sin(PI * u)
        const loose = post ? 0 : tension * (0.006 * sin(6 * v + seed) + 0.003 * wave)
        d = depth + 0.0018 + Math.max(-0.002, loose) + 0.0006 * wave
        t += 0.0012 * wave
        y -= sag * tension * v ** 8 + 0.009 * cos(seed + u * 5) * (1 - v) ** 9
        if (!post) y -= v ** 12 * (0.005 + 0.009 * sin(seed + 2 * u))
      }
      points.push(...(side ? [z + normal * d, y, t] : [t, y, z + normal * d]))
      uv.push(cap ? t : u, v)
      if (i && j) {
        const p = i * (rows + 1) + j,
          q = p - rows - 1
        triangles.push(q - 1, p - 1, p, q - 1, p, q)
      }
    }
  }
  return { points, uv, triangles }
}
