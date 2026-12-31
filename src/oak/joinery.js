import { relief } from '../minimal/details.js'
// Coordinate convention for freestanding joinery: origin at the wall,
// +x projects into the room and +z runs along the face.
import { PI, sin, cos, tau } from './model.js'
import { details } from './details.js'
export function joinery(s) {
  const { box, rod, panel, at, drape, turn, oval, random } = s
  const { books, pot, sprig } = details(s)
  function light(x, z, h = 2.624, r = 0.047) {
    rod('graphite', [x, h - 0.012, z], [x, h, z], r, r + 0.005, 24)
    rod('bulb', [x, h - 0.013, z], [x, h - 0.012, z], r * 0.73, r * 0.73, 24)
  }
  function ceiling(x, z, X, Z, y = 2.624, m = 'chalk') {
    panel(m, (x + X) / 2, y, (z + Z) / 2, X - x, Z - z, 'y-', 12)
  }
  function floor(x, z, X, Z, y = 0.003, m = 'plank') {
    panel(m, (x + X) / 2, y, (z + Z) / 2, X - x, Z - z, 'y+', 23)
  }
  // Wall segment endpoints follow the mirror-corrected survey. Sign indicates
  // which side to finish and whether to add a skirting or tile return.
  function wall(axis, p, a, b, sign, top = 2.635, base = 0, m = 'chalk', trim = true) {
    if (b - a < 0.001) return
    const ew = axis === 'x'
    const q = p + sign * 0.006,
      t = (a + b) / 2
    panel(
      m,
      ew ? q : t,
      (base + top) / 2,
      ew ? t : q,
      b - a,
      top - base,
      axis + (sign > 0 ? '+' : '-'),
      13,
    )
    if (trim && base === 0) {
      const edge = p + sign * 0.014
      box('ash', ew ? edge : t, 0.046, ew ? t : edge, ew ? 0.016 : b - a, 0.086, ew ? b - a : 0.016)
    }
  }
  const side = (...args) => wall('x', ...args)
  const end = (...args) => wall('z', ...args)
  function casing(l, r, z, h = 2.32, d = 0.192) {
    for (const x of [l, r]) box('oak', x, h / 2, z, 0.048, h, d, 0.003, 4)
    box('oak', (l + r) / 2, h - 0.014, z, r - l, 0.034, d, 0.003, 5)
    box('stone', (l + r) / 2, 0.001, z, r - l, 0.012, d)
  }
  // Fully open leaves. Keep the handles on the free edge of each leaf.
  function door(x, z, length, direction, m = 'ash', height = 2.27) {
    s.part('door' + Math.floor(x * 10), () => {
      at(x, 0, z, direction, () => {
        box(m, 0, height / 2 + 0.012, 0, 0.044, height, length, 0.006, 7)
        for (const y of [0.243, 1.12, 2.047])
          rod('brass', [0, y, -length * 0.5], [0, y + 0.121, -length * 0.5], 0.011)
        for (const a of [-1, 1]) {
          const h = length * 0.5 - 0.073
          box('walnut', a * 0.023, height / 2 + 0.011, -length * 0.24, 0.004, height - 0.02, 0.006)
          box('graphite', 0.027 * a, 1, h, 0.012, 0.143, 0.043, 0.005)
          rod('brass', [0.031 * a, 1.037, h], [0.071 * a, 1.037, h], 0.012)
          box('brass', a * 0.07, 1.037, h - 0.063, 0.023, 0.019, 0.146, 0.007)
        }
      })
    })
  }
  function closet(x, z, yaw, w, d, n, finish = 'ivory', h = 2.59) {
    at(x, 0, z, yaw, () => {
      box('walnut', 0.022, h * 0.5, 0, 0.021, h - 0.017, w, 0, 3)
      for (let i = 0; i < 6; i++) {
        const y = 0.067 + ((h - 0.094) * i) / 5
        box('oak', d * 0.47, y, 0, d * 0.91, 0.023, w)
        if (i < 5)
          for (let k = 0; k < 2; k++)
            box(
              i % 2 ? 'linen' : 'flax',
              d * 0.5,
              y + 0.052 + k * 0.074,
              w * 0.25,
              d * 0.68,
              0.078,
              w * 0.35,
              0.026,
              3,
            )
      }
      for (let i = 0; i < n; i++) {
        const t = (w / n) * (i + 0.5) - w * 0.5
        s.part('closet' + Math.floor(x) + '-' + i, () => {
          box(finish, d - 0.015, (h + 0.077) * 0.5, t, 0.03, h - 0.089, w / n - 0.006, 0.004, 6)
          box(
            'oak',
            d + 0.006,
            1.138,
            t + (i % 2 ? 1 : -1) * ((w / n) * 0.5 - 0.054),
            0.038,
            0.844,
            0.022,
            0.006,
          )
        })
      }
      for (const a of [-1, 1]) box('oak', d * 0.5, h * 0.5, a * w * 0.5, d, h, 0.017, 0, 4)
    })
  }
  function library(x, z, yaw, w, h, count = 8) {
    at(x, 0, z, yaw, () => {
      for (let i = 0; i < count; i++) {
        const H = 0.144 + random() * 0.128,
          W = w / count
        box(
          ['paper', 'jade', 'book', 'umber', 'clay', 'ash', 'sage'][i % 7],
          0,
          h + H / 2,
          W * (i + 0.5) - w * 0.5,
          0.136 + random() * 0.038,
          H,
          W - 0.003,
          0.0017,
        )
        if (i % 3)
          for (const y of [0.02, 0.028, H - 0.023])
            box('brass', 0.09, h + y, W * (i + 0.5) - w * 0.5, 0.002, 0.003, W - 0.006)
      }
    })
  }
  // Textile reliefs with oak surrounds, staggered semi-circular sun and hills.
  function art(x, y, z, yaw, w, h, variant = 0) {
    if (s.minimal) return relief(s, x, y, z, yaw, w, h, variant)
    at(x, y, z, yaw, () => {
      box('walnut', 0.024, 0, 0, 0.039, h, w, 0.003, 5)
      box('paper', 0.044, 0, 0, 0.008, h - 0.033, w - 0.033, 0, 6)
      panel('linen', 0.049, 0, 0, w * 0.865, h * 0.894, 'x+', 9)
      const colors = [
        ['clay', 'sand', 'jade', 'umber'],
        ['ochre', 'mist', 'pine', 'moss'],
        ['rust', 'sand', 'cocoa', 'pine'],
      ][variant]
      const rad = Math.min(w, h) * 0.135
      rod(colors[0], [0.05, h * 0.14, -w * 0.124], [0.055, h * 0.14, -w * 0.124], rad, rad, 48)
      for (let j = 0; j < 3; j++)
        drape(colors[j + 1], 42, 2, (u, v) => {
          u = 1 - u
          const top = 0.032 - j * 0.116 + 0.081 * cos(PI * (1.36 * u + j * 0.68 + variant * 0.58))
          return [0.057 + j * 0.004, h * (top * (1 - v) - v * 0.391), (u - 0.5) * w * 0.733]
        })
    })
  }
  function curtain(x, z, width, h, style = 'flax', base = 0.028) {
    drape(style, 48, 21, (u, v) => {
      const a = tau * (4 * u + 0.025 * sin(v * 6.7 + u * 9))
      return [
        x + (u - 0.5) * width * (1 + 0.1 * v),
        base + (1 - v) * (h - base) + 0.01 * cos(a) * v,
        z + 0.05 * (1 + v * 0.23) * sin(a) + 0.011 * sin(u * 23 + v * 7),
      ]
    })
  }
  function switchPlate(x, z, yaw) {
    at(x, 1.28, z, yaw, () => {
      box('ivory', 0.016, 0, 0, 0.022, 0.094, 0.098, 0.005)
      for (const i of [-1, 1]) box('paper', 0.03, 0.001, 0.021 * i, 0.009, 0.074, 0.038, 0.002)
    })
  }
  function pendant(x, z, bottom, h, r = 0.108) {
    rod('walnut', [x, h - 0.028, z], [x, h, z], 0.057, 0.057, 20)
    rod('graphite', [x, bottom + r, z], [x, h - 0.021, z], 0.0035)
    if (s.minimal) {
      rod('graphite', [x, bottom + 0.164, z], [x, bottom + 0.342, z], 0.032, 0.032, 26)
      rod('bulb', [x, bottom + 0.032, z], [x, bottom + 0.17, z], 0.025, 0.025, 24)
      rod('graphite', [x, bottom + 0.024, z], [x, bottom + 0.038, z], 0.027, 0.027, 24)
      return
    }
    rod('brass', [x, bottom + r * 1.94, z], [x, bottom + 2 * r + 0.074, z], 0.022, 0.022, 18)
    oval('lantern', x, bottom + r, z, r * 2, r * 2, r * 2, [0, 0, 0], 28)
  }
  function bench(x, z, w, y, m = 'flax') {
    box(m, x, y + 0.045, z, w, 0.08, 0.589, 0.038, 6, [0, 0, 0], 0.009)
    box(
      'moss',
      x - w * 0.348,
      y + 0.203,
      z,
      0.354,
      0.295,
      0.13,
      0.06,
      9,
      [-0.1, 0.06, -0.12],
      0.024,
    )
    box(
      'linen',
      x - w * 0.199,
      y + 0.162,
      z + 0.055,
      0.298,
      0.217,
      0.106,
      0.045,
      9,
      [-0.08, 0.122, 0.1],
      0.021,
    )
  }
  function consoleTable(x, z, yaw, w) {
    at(x, 0, z, yaw, () => {
      box('honey', 0.154, 0.461, 0, 0.299, 0.549, w)
      for (const t of [-1, 1])
        box('oak', 0.309, 0.462, t * w * 0.25, 0.026, 0.53, w * 0.5 - 0.007, 0.005, 7)
      box('stone', 0.164, 0.754, 0, 0.326, 0.032, w + 0.021, 0.004, 9)
      books(0.168, 0.771, -w * 0.25, 0.87)
      pot('ivory', 0.173, 0.771, w * 0.243, 0.092, 0.193, 1)
      sprig(0.173, 0.943, w * 0.243, 0.364, 0.137, 5)
      pot('jade', 0.187, 0.77, w * 0.072, 0.064, 0.115, 1)
    })
  }
  return {
    light,
    ceiling,
    floor,
    side,
    end,
    casing,
    door,
    closet,
    library,
    art,
    curtain,
    switchPlate,
    pendant,
    bench,
    consoleTable,
  }
}
