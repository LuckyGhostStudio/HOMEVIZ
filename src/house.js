import { bays, bathWindow, kitchenWindow, platformZ, bareOpening, windowFrame } from './windows.js'
import { buildGuards } from './guard.js'

// All measurements in metres. +X right on the mirrored plan, +Z south, +Y up.
// Z=0 is the north bay beam. X=0 is the kitchen's outer wall axis.
export const H = 2.76
const door = 2.32,
  head = 2.39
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
slab(7.5, -0.9, 10.5, platformZ, 'rough', -0.035)
slab(7.5, platformZ, 10.5, 3, 'screed')
slab(10.5, -0.9, 13.6, 3, 'screed')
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
across(0.7, 5.4, 7.4, 0.2, [bathWindow])
across(3, 5.32, 7.5, 0.16, [[6.39, 7.19]])
along(7.5, -0.9, 2.92, 0.2)
beam(3.99, 2.9, 5.32, 3.11, 2.42)
pipe(5.58, 0.91, -0.19)
// Low horizontal kitchen waste stub, visible below the window, and
// the narrower, clipped service riser beside the opening to the dining room.
box('pvc', 0.18, 7.12, 0.253, 7.32, 0.125, 0.2, false)
box('gasket', 0.187, 7.115, 0.246, 7.123, 0.132, 0.193, false)
beam(1.54, 3.8, 1.7, 7.31, 2.46)
pipe(1.626, 4.115, 1.12, H, 0.021, 'metal')
box('metal', 1.6, 4.09, 1.701, 4.14, 1.1, 1.15, false)
box('metal', 1.537, 4.09, 1.65, 4.14, H - 0.08, H - 0.03, false)
box('metal', 1.503, 4.09, 1.545, 5.58, H - 0.07, H - 0.02, false)
box('metal', 1.545, 5.53, 1.77, 5.58, H - 0.07, H - 0.02, false)
box('metal', 3.99, 0.84, 4.027, 2.95, H - 0.054, H - 0.014, false)
box('metal', 2.04, 3.105, 4.012, 3.141, H - 0.054, H - 0.014, false)
box('metal', 1.912, 3.12, 1.95, 4.31, H - 0.054, H - 0.014, false)
box('utility', 5.296, 1.34, 5.322, 1.66, 1.86, 2.04, false)
box('pvc', 5.295, 1.35, 5.322, 1.67, 0.37, 0.64, false)

// Master suite with internal washroom and recessed window.
along(15.9, -0.9, 8.3, 0.2)
along(13.6, -0.9, 3.08, 0.16)
across(1.6, 13.68, 15.8, 0.14, [[14.2, 15.04]])
across(3, 12.38, 13.52, 0.16)
along(12.3, 3.08, 8.3, 0.16, [[3.22, 4.095]])
beam(13.52, 2.88, 15.8, 3.1, 2.37)
pipe(15.57, -0.54, 0.89)
pipe(13.93, 1.2, -0.2, -0.07, 0.046)
pipe(5.74, 2.69, -0.18, -0.06, 0.046)

// Bedroom corridor. The two opposing doors nearest the living room line up.
across(3, 7.5, 10.5, 0.16, [[9.36, 10.31]])
along(10.5, -0.9, 2.92, 0.2)
across(3, 10.5, 12.38, 0.16, [[10.64, 11.5, 0, 2.265]])
across(4.2, 9.1, 12.22, 0.16, [[9.24, 10.2]])
along(9, 4.12, 9.75, 0.2)
beam(8.88, 3.075, 9.1, 4.12, 2.4)
beam(10.4, 3.08, 10.6, 4.12, 2.42)
beam(7.6, 2.815, 13.52, 3.13, 2.4)
beam(9.1, 4.075, 12.22, 4.28, 2.45)
beam(12.0, 4.28, 12.22, 7.3, 2.46)
beam(12.11, 3.08, 12.22, 4.12, 2.43)

// Full-width concrete seats, with narrower recessed windows behind.
for (const { left, right, north, a, b, bath } of bays) {
  const z = north ? -0.8 : 8.2
  const sill = bath ? 0.89 : 0.59
  const opening = [a, b, sill, head]
  across(z, left, right, 0.2, [opening])
  const start = north ? -0.7 : 7.31,
    end = north ? 0.1 : 8.1
  box('screed', left, start - 0.002, right, end + 0.002, -0.24, sill)
  beam(left, start, right, end, head + 0.015)
  beam(left, north ? -0.105 : 7.29, right, north ? 0.1 : 7.5, 2.36)
  windowFrame(box, opening, z, north ? 1 : -1, bath ? 'bath' : 'bedroom')
}
windowFrame(box, bathWindow, 0.7, 1, 'high')

// Both sides of this opening show concrete, including the entire sill.
// Keep the ledge separate from the bed space even when jumping.
across(platformZ, 7.6, 10.4, 0.24, [bareOpening])
beam(7.6, -0.9, 10.4, -0.66, 2.32)
across(7.4, 0.1, 1.8, 0.18, [kitchenWindow])
windowFrame(box, kitchenWindow, 7.4, -1, 'kitchen')
across(7.4, 1.8, 8.9, 0.2, [[3.96, 6.96, 0, 2.28]])
beam(0.1, 9.49, 8.9, 9.75, 2.32)
beam(1.68, 7.5, 1.9, 9.49, 2.48)
pipe(0.26, 7.67, -0.04, H, 0.061)
// Pale mortar returns around the balcony and service-platform openings.
function reveal(z, x, X, lo, hi, sign, w) {
  const b = z + sign * 0.008
  const trim = (l, r, y, Y) => box('trim', l, Math.min(b, z), r, Math.max(b, z), y, Y, false)
  trim(x - w, x, lo, hi)
  trim(X, X + w, lo, hi)
  trim(x - w, X + w, hi, hi + w)
}
reveal(7.5, 3.96, 6.96, -0.045, 2.28, 1, 0.105)
reveal(platformZ - 0.12, bareOpening[0], bareOpening[1], bareOpening[2], bareOpening[3], -1, 0.084)
reveal(7.49, kitchenWindow[0], kitchenWindow[1], kitchenWindow[2], kitchenWindow[3], 1, 0.056)

export const wraps = buildGuards(box)
// Elevator landing. The shared passage beyond the west doorway is
// represented only to the visible return. The tour ends at this threshold.
along(
  1.5,
  -2,
  0.6,
  0.2,
  [
    [-1.52, -0.965, 0.61, 2.31],
    [-0.865, 0.035, 0, 2.34],
  ],
  'tile',
)
beam(1.59, -2, 5.4, -1.76, 2.4)
beam(5.19, -1.76, 5.4, 0.6, 2.41)
box('tile', 1.6, 0.55, 3.96, 0.601, -0.025, H)
box('tile', 1.59, -1.98, 1.83, -1.68)
// Lift entrance, pale reveal, call panel and adjacent service recess.
box('metal', 2.295, 0.529, 3.245, 0.55, 0, 2.31)
box('gasket', 2.763, 0.519, 2.777, 0.529, 0, 2.31, false)
box('cast', 2.24, 0.512, 3.3, 0.55, 2.31, 2.425)
for (const x of [2.24, 3.245]) box('cast', x, 0.512, x + 0.055, 0.55, 0, 2.31)
box('bolt', 1.87, 0.52, 1.99, 0.55, 0.96, 1.32, false)
box('gasket', 1.885, 0.514, 1.975, 0.52, 1.08, 1.22, false)
box('trim', 1.91, 0.51, 1.948, 0.518, 1.015, 1.055, false)
box('gasket', 1.6, 0.089, 1.615, 0.535, 1.01, 1.7, false)
box('metal', 1.612, 0.105, 1.622, 0.514, 1.036, 1.675, false)
box('valve', 1.623, 0.167, 1.68, 0.236, 1.036, 1.37, false)
box('valve', 1.623, 0.128, 1.688, 0.29, 1.256, 1.29, false)
box('trim', 1.415, -1.52, 1.492, -0.965, 0.61, 2.31)
box('gasket', 1.491, -1.486, 1.505, -0.997, 0.647, 2.275)
box('trim', 1.5, -0.865, 1.58, 0.035, -0.02, 0.018, false)
for (const z of [-0.865, 0.01]) box('trim', 1.484, z, 1.58, z + 0.025, 0, 2.338)
box('trim', 1.48, -0.865, 1.58, 0.035, 2.31, 2.34)
box('tile', 0.09, -0.97, 1.41, 0.14, -0.24, -0.025, false)
box('ceil', 0.09, -0.97, 1.41, 0.14, 2.48, 2.6, false)
for (const z of [-0.97, 0.035]) box('wall', 0.09, z, 1.41, z + 0.105, -0.025, 2.48)
// Short visual backdrop in the shared stair landing beyond the walk limit.
box('outside', -0.92, -1.15, -0.82, 0.57, -0.19, 2.86, false)
box('tile', -0.82, -0.97, 0.09, 0.14, -0.22, -0.025, false)
box('tile', 0.09, -0.865, 0.18, 0.035, 2.13, 2.48, false)
box('rail', 0.06, -0.865, 0.11, 0.035, 1.019, 1.068, false)
box('utility', 0.054, -0.865, 0.114, 0.035, 0.971, 1.039, false)
box('glass', 0.08, -0.865, 0.092, 0.035, 0.095, 0.971, false)
box('rail', 0.054, -0.562, 0.103, -0.517, 0.025, 1.02, false)
box('cast', 0.015, -0.865, 0.14, 0.035, -0.025, 0.095, false)
box('valve', 0.45, -0.72, 1.4, -0.68, 2.3, 2.35, false)
box('valve', 1.1, -0.8, 1.15, -0.57, 2.25, 2.38, false)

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
// Lower return and access cap on the exposed stack in the shared bathroom.
box('pvc', 5.533, 0.91, 5.626, 1.2, -0.177, -0.081, false)
box('pvc', 5.52, 1.168, 5.64, 1.195, -0.19, -0.068, false)
box('pvc', 15.525, -0.53, 15.615, -0.406, 1.21, 1.3, false)
box('pvc', 15.51, -0.419, 15.63, -0.395, 1.195, 1.315, false)
