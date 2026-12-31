// All measurements in metres. +X right on the mirrored plan, +Z south, +Y up.
// Z=0 is the north bay beam. X=0 is the kitchen's outer wall axis.
export const H = 2.76
const door = 2.32,
  head = 2.39,
  sill = 0.59
export const boxes = []
export const pipes = []
export const slabs = []
export const walls = []

// Each box is [minX, minY, minZ, maxX, maxY, maxZ], also used by the light baker.
function box(mat, x, z, X, Z, y = 0, Y = H, solid = true) {
  const b = { mat, bounds: [x, y, z, X, Y, Z], solid }
  boxes.push(b)
  return b
}
function slab(x, z, X, Z, mat = 'floor', h = 0) {
  slabs.push(box(mat, x, z, X, Z, h - 0.24, h, false))
  box('ceil', x, z, X, Z, H, H + 0.14, false)
}
function wall(axis, p, a, b, thick = 0.16, openings = [], mat = 'wall') {
  const u = p - thick / 2,
    v = p + thick / 2
  function part(l, r, y, Y) {
    if (r - l < 0.0001 || Y - y < 0.0001) return
    if (y === 0) y = -0.235
    const piece = axis === 'x' ? box(mat, l, u, r, v, y, Y) : box(mat, u, l, v, r, y, Y)
    if (y < 0.35) walls.push(piece)
  }
  let last = a
  for (const [l, r, low = 0, high = door] of openings) {
    part(last, l, 0, H)
    part(l, r, 0, low)
    part(l, r, high, H)
    last = r
  }
  part(last, b, 0, H)
}
const across = (...args) => wall('x', ...args)
const along = (...args) => wall('z', ...args)
function beam(x, z, X, Z, bottom = 2.48) {
  box('cast', x, z, X, Z, bottom, H, false)
}
function pipe(x, z, base = 0, top = H, r = 0.055, mat = 'pvc') {
  pipes.push({ x, z, base, top, r, mat })
}

// Separate the depressed waterproof floors and outdoor thresholds.
slab(-0.1, 3.7, 1.8, 7.4)
slab(1.7, 3, 1.8, 3.7)
slab(-0.1, 7.4, 9.1, 9.75, 'rough', -0.045)
slab(1.8, 3, 9, 7.4)
// The elevator shaft behind the return stays outside the walkable shell.
slab(3.9, 0.7, 5.4, 3)
slab(1.4, -2, 5.4, 0.7, 'cover', -0.025)
slab(5.4, 0.7, 7.5, 3, 'wet', -0.19)
slab(7.5, -0.8, 13.6, 3, 'screed')
slab(13.6, -0.8, 16, 1.6, 'wet', -0.21)
slab(13.6, 1.6, 16, 3, 'screed')
slab(9, 3, 16, 4.2, 'screed')
slab(9, 4.2, 16, 8.3, 'screed')

// Kitchen, elevator return, entry and public bathroom.
along(0, 3.6, 9.75, 0.2)
across(3.7, 0.1, 1.7, 0.2)
along(1.8, 3.1, 7.31, 0.2, [[4.445, 6.535, 0, 2.32]])
across(3, 1.7, 4, 0.2, [], 'cast')
along(3.9, 0.8, 2.9, 0.2, [], 'cast')
along(5.4, 0.8, 2.92, 0.16)
across(0.7, 1.4, 5.4, 0.2, [[4.06, 5.29, 0, 2.4]])
across(0.7, 5.4, 7.4, 0.2, [[6.43, 7.08, 1.44, 2.32]])
across(3, 5.32, 7.5, 0.16, [[6.39, 7.19]])
along(7.5, -0.9, 2.92, 0.2)
beam(3.99, 2.9, 5.32, 3.11, 2.42)
pipe(5.58, 0.91, -0.19)
pipe(0.27, 7.09, 0, 0.2, 0.04)
pipe(1.56, 3.96, 0.84, H, 0.024, 'metal')
box('metal', 1.533, 3.94, 1.585, 5.58, H - 0.07, H - 0.02, false)
box('metal', 1.585, 5.53, 1.77, 5.58, H - 0.07, H - 0.02, false)
box('metal', 3.99, 0.84, 4.027, 2.95, H - 0.054, H - 0.014, false)
box('metal', 2.04, 3.105, 4.012, 3.141, H - 0.054, H - 0.014, false)
box('metal', 1.912, 3.12, 1.95, 4.31, H - 0.054, H - 0.014, false)
box('utility', 3.996, 1.21, 4.017, 1.88, 1.58, 1.92, false)
box('pvc', 3.997, 1.55, 4.018, 2.04, 0.37, 0.67, false)

// Master suite with internal washroom and recessed window.
along(15.9, -0.9, 8.3, 0.2)
along(13.6, -0.9, 3.08, 0.16)
across(1.6, 13.68, 15.8, 0.14, [[14.2, 15.04]])
across(3, 12.38, 13.52, 0.16)
along(12.3, 3.08, 8.3, 0.16, [[3.12, 4.055]])
beam(13.52, 2.88, 15.8, 3.1, 2.47)
pipe(15.57, -0.54, 0.89)
pipe(13.93, 1.2, -0.2, -0.07, 0.046)
pipe(5.74, 2.69, -0.18, -0.06, 0.046)

// Bedroom corridor. The two opposing doors nearest the living room line up.
across(3, 7.5, 10.5, 0.16, [[9.36, 10.31]])
along(10.5, -0.9, 2.92, 0.2)
across(3, 10.5, 12.38, 0.16, [[10.655, 11.59]])
across(4.2, 9.1, 12.22, 0.16, [[9.24, 10.2]])
along(9, 4.12, 9.75, 0.2)
beam(8.88, 3.075, 9.1, 4.12, 2.4)
beam(10.4, 3.08, 10.6, 4.12, 2.42)
beam(7.6, 2.815, 13.52, 3.13, 2.4)
beam(9.1, 4.075, 12.22, 4.345, 2.45)
beam(12.11, 3.08, 12.22, 4.12, 2.43)

// Glazing and metal profiles, including the low fixed lights of three-panel bays.
function windowFrame(l, r, z, lo, hi, panes = 1, mat = 'glass', split = false) {
  const bar = (a, b, y, Y, offset = 0) =>
    box('frame', a, z - 0.041 + offset, b, z + 0.041 + offset, y, Y, false)
  bar(l, r, lo, lo + 0.058)
  bar(l, r, hi - 0.058, hi)
  const w = (r - l) / panes
  for (let i = 0; i <= panes; i++) {
    const x = l + w * i
    bar(Math.max(l, x - 0.044), Math.min(r, x + 0.044), lo + 0.058, hi - 0.058)
    if (i === panes) break
    if (split && (i === 0 || i === panes - 1)) {
      const m = lo + (hi - lo) * 0.31
      bar(x + 0.04, x + w - 0.04, m - 0.036, m + 0.036)
      if (panes === 1) continue
      bar(x + 0.063, x + w - 0.063, m + 0.05, m + 0.076, 0.012)
      bar(x + 0.063, x + 0.087, m + 0.07, hi - 0.06, 0.012)
      bar(x + w - 0.087, x + w - 0.063, m + 0.07, hi - 0.06, 0.012)
      const h = x + (i === 0 ? w - 0.135 : 0.135)
      box('metal', h - 0.013, z - 0.085, h + 0.013, z + 0.085, m + 0.29, m + 0.44, false)
    }
  }
  box(mat, l + 0.02, z - 0.006, r - 0.02, z + 0.006, lo + 0.02, hi - 0.02, false)
}
function bay(l, r, north, a, b, h = sill) {
  const z = north ? -0.8 : 8.2
  across(z, l, r, 0.2, [[a, b, h, head]])
  const x = l,
    X = r
  const start = north ? -0.7 : 7.31,
    end = north ? 0.1 : 8.1
  box('screed', l, start - 0.002, r, end + 0.002, -0.24, h)
  beam(x, start, X, end, head + 0.015)
  beam(x, north ? -0.105 : 7.29, X, north ? 0.1 : 7.5, 2.36)
  windowFrame(a, b, z, h, head, h === sill ? 3 : 1, h === sill ? 'glass' : 'frost', true)
}
bay(9.1, 12.22, false, 9.88, 11.72)
bay(12.38, 15.8, false, 13.15, 15.0)
bay(10.6, 13.52, true, 11.11, 12.97)
bay(13.68, 15.8, true, 14.18, 15.1, 0.89)
windowFrame(6.43, 7.08, 0.7, 1.44, 2.32, 1, 'frost')

// The equipment ledge is accessible only by selecting the inspection viewpoint.
across(0, 7.6, 10.4, 0.2, [[7.99, 10.18, 0.88, 2.4]])
beam(7.6, -0.9, 10.4, -0.68, 2.38)
across(7.4, 0.1, 1.8, 0.18, [[0.62, 1.49, 0.96, 2.2]])
windowFrame(0.62, 1.49, 7.4, 0.96, 2.2)
across(7.4, 1.8, 8.9, 0.2, [[3.96, 6.96, 0, 2.28]])
beam(0.1, 9.49, 8.9, 9.75, 2.32)
beam(1.68, 7.5, 1.9, 9.49, 2.48)
pipe(0.26, 7.67, -0.04, H, 0.061)

function guard(a, b, z, side = false, wrapped = true) {
  function run(m, l, r, depth, y, Y, solid = false) {
    box(
      m,
      ...(side ? [z - depth / 2, l, z + depth / 2, r] : [l, z - depth / 2, r, z + depth / 2]),
      y,
      Y,
      solid,
    )
  }
  run('cast', a, b, 0.195, -0.06, 0.095, true)
  run('metal', a, b, 0.041, 0.157, 0.194)
  run('metal', a, b, 0.085, 1.14, 1.215)
  run('blue', a, b, 0.089, 1.091, 1.208)
  const n = Math.ceil((b - a) / 1.35)
  for (let i = 0; i <= n; i++) {
    const t = a + 0.025 + ((b - a - 0.05) * i) / n
    run('metal', t - 0.023, t + 0.023, 0.055, 0.095, 1.145, true)
    run('metal', t - 0.055, t + 0.055, 0.092, 0.095, 0.117)
  }
  run('glass', a + 0.024, b - 0.024, 0.012, 0.193, 1.14)
  if (!wrapped) return
  const gaps = Math.round((b - a) / 0.36)
  for (let i = 0; i < gaps; i++) {
    const t = a + ((i + 0.5) * (b - a)) / gaps
    run('blue', t - 0.113, t + 0.113, 0.035, 0.182, 1.099)
    run('metal', t - 0.098, t - 0.083, 0.026, 0.18, 1.1)
  }
}
guard(0.1, 8.9, 9.625)
guard(7.6, 10.4, -0.79)
guard(1.51, 5.3, -1.89, false, false)
guard(-1.89, 0.6, 5.3, true, false)
along(1.5, -2, 0.6, 0.2, [], 'tile')
beam(1.59, -2, 5.4, -1.76, 2.4)
beam(5.19, -1.76, 5.4, 0.6, 2.41)
box('tile', 1.6, 0.55, 3.96, 0.601, -0.025, H)
box('metal', 2.02, 0.53, 3.48, 0.55, 0, 2.36)
box('frame', 2.74, 0.512, 2.76, 0.53, 0, 2.36)
box('frame', 2.0, 0.507, 3.5, 0.53, 2.36, 2.4)
box('frame', 1.995, 0.507, 2.02, 0.53, 0, 2.36)
box('frame', 3.48, 0.507, 3.505, 0.53, 0, 2.36)
box('frame', 1.731, 0.524, 1.877, 0.54, 1.03, 1.3, false)
box('tile', 1.59, -1.98, 1.93, -1.39)

// Visible returns of the adjoining building above and below the open landings.
// They are visual context only and do not extend the walkable plan.
for (const [x, z, X, Z] of [
  [5.4, 0.72, 7.5, 1],
  [7.42, -0.795, 7.59, 0.78],
  [7.5, -0.795, 16, -0.65],
  [9.04, 7.51, 9.22, 8.27],
  [9.06, 8.14, 16, 8.28],
]) {
  box('outside', x, z, X, Z, -13, -0.22, false)
  box('outside', x, z, X, Z, H + 0.07, 12, false)
}

// A few permanent service details visible in the unoccupied shell.
pipe(7.32, -0.23, -13, 12, 0.048)
box('metal', 7.25, -0.32, 7.4, -0.15, 1.55, 1.59, false)
box('metal', 7.25, -0.32, 7.4, -0.15, 0.29, 0.33, false)
box('pvc', 0.233, 7.67, 0.287, 7.955, 2.235, 2.29, false)
box('pvc', 0.233, 7.91, 0.287, 7.955, 2.29, H, false)
box('pvc', 5.535, 0.86, 5.624, 1.046, 0.99, 1.08, false)
box('pvc', 15.525, -0.53, 15.615, -0.406, 1.21, 1.3, false)
